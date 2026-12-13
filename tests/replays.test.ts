import { describe, expect, it, vi } from 'vitest';
import { createBallState } from '../src/game/game-state';
import { advanceGameFrame } from '../src/game/advance-game';
import { idle } from '../src/playtest/simulation';
import {
  MAX_CLIP_BYTES,
  ReplayTimeline,
  parseReplay,
  replayTable,
  replayStateHash,
  verifiedTimeline,
} from '../src/replay/clip';
import { switchyardDemo } from '../src/replay/switchyard-demo';
import worker, { type Env } from '../src/server/worker';
import { buildReplayPath, getReplayId } from '../src/app/routes';

const wire = () =>
  JSON.parse(JSON.stringify(switchyardDemo())) as ReturnType<
    typeof switchyardDemo
  >;

it('preserves the end state of a trimmed replay with a held input at the cut', () => {
  const demo = wire();
  const original = verifiedTimeline(parseReplay(demo));
  const trimmed = original.clip(demo.tableId, 140, 310, 150);
  expect(trimmed.inputs[0].input.leftPressed).toBe(true);
  const replay = verifiedTimeline(
    parseReplay(JSON.parse(JSON.stringify(trimmed))),
  );
  expect(replay.finalState).toEqual(original.stateAt(310));
  expect(replay.stateAt(trimmed.retryFrame)).toEqual(original.stateAt(150));
});

it('restores the same retry state and rewards the demo shot', () => {
  const clip = wire();
  const replay = verifiedTimeline(parseReplay(clip));
  const marker = replay.stateAt(clip.retryFrame);
  const board = replayTable(clip.tableId)!.board;
  const score = (takeShot: boolean) => {
    let state = replay.stateAt(clip.retryFrame);
    const hits: string[] = [];
    for (
      let frame = clip.retryFrame;
      frame < clip.frameDurations.length;
      frame++
    ) {
      const controls = takeShot ? replay.inputAt(frame + 1) : idle;
      const result = advanceGameFrame(
        state,
        board,
        controls,
        clip.frameDurations[frame],
      );
      state = result.state;
      hits.push(...result.events.map(({ type }) => type));
      if (state.status !== 'playing') break;
    }
    return { score: state.score, hits };
  };
  expect(
    score(true).hits.filter((type) => type === 'drop-target-hit'),
  ).toHaveLength(2);
  expect(score(true).score).toBeGreaterThan(score(false).score);
  expect(replay.stateAt(clip.retryFrame)).toEqual(marker);
  expect(replayStateHash(replay.finalState)).toBe(clip.finalHash);
});

it('replays a multiball drain through game over and keeps both balls at the retry marker', () => {
  const initialState = wire().initialState;
  const board = replayTable('switchyard')!.board;
  initialState.rules.ballsRemaining = 1;
  initialState.rules.currentBall = initialState.rules.ballsPerGame;
  initialState.ball.position = { x: 340, y: board.drainY + 30 };
  initialState.additionalBalls = [createBallState(board)];
  initialState.additionalBalls[0].id = 2;
  initialState.additionalBalls[0].position = { x: 500, y: board.drainY + 30 };
  const timeline = new ReplayTimeline(
    {
      initialState,
      frameDurations: Array.from({ length: 122 }, () => 1 / 120),
      inputs: [{ frame: 0, input: idle }],
    },
    board,
  );
  const clip = parseReplay(
    JSON.parse(JSON.stringify(timeline.clip('switchyard', 0, 122, 0))),
  );
  const replay = verifiedTimeline(clip);
  expect(replay.stateAt(clip.retryFrame).additionalBalls).toHaveLength(1);
  expect(replay.finalState.status).toBe('game-over');
});

it('tolerates small numeric differences when verifying playback', () => {
  const state = wire().initialState;
  const other = structuredClone(state);
  state.ball.position.x = 190.1234;
  other.ball.position.x = 190.123400001;
  expect(replayStateHash(state)).toBe(replayStateHash(other));
});

it('rejects incompatible versions, malformed device states, and bad hashes', () => {
  const clip = wire();
  expect(() => parseReplay({ ...clip, simulationVersion: -1 })).toThrow(
    /incompatible/,
  );
  clip.initialState.spinners[0].rotationProgress = 1e10;
  expect(() => parseReplay(clip)).toThrow(/device/);
  expect(() => verifiedTimeline({ ...wire(), finalHash: '0' })).toThrow(
    /verified/,
  );
});

it('resolves replay links under a configured base', () => {
  expect(
    getReplayId(buildReplayPath('switchyard-demo', '/pinball'), '/pinball'),
  ).toBe('switchyard-demo');
  expect(getReplayId('/pinball/physics', '/pinball')).toBeUndefined();
});

describe('replay API', () => {
  const origin = 'https://tiltminimal.com';
  const post = (body: string, requestOrigin = origin) =>
    new Request(`${origin}/api/replays`, {
      method: 'POST',
      headers: { Origin: requestOrigin, 'Content-Type': 'application/json' },
      body,
    });

  function fixture() {
    const rows = new Map<string, { payload: string; expires: number }>();
    const prepare = vi.fn((sql: string) => ({
      bind: (...args: unknown[]) => ({
        async run() {
          if (sql.startsWith('INSERT INTO replays('))
            rows.set(String(args[0]), {
              payload: String(args[1]),
              expires: Number(args[2]),
            });
          if (sql.startsWith('DELETE')) {
            for (const [id, row] of rows)
              if (row.expires <= Number(args[0])) rows.delete(id);
          }
        },
        async all() {
          const row = rows.get(String(args[0]));
          return { results: row && row.expires > Number(args[1]) ? [row] : [] };
        },
      }),
    }));
    const limiter = vi.fn(async () => ({ success: true }));
    const env = {
      DB: {
        prepare,
        batch: async (statements: { run(): Promise<void> }[]) => {
          for (const statement of statements) await statement.run();
        },
      },
      EVENT_LIMITER: { limit: limiter },
      REPLAY_LIMITER: { limit: limiter },
      ASSETS: { fetch: vi.fn(async () => new Response('page')) },
    } as unknown as Env;
    return { env, rows, prepare, limiter };
  }

  it('publishes, loads, expires, and purges a link', async () => {
    const { env, rows } = fixture();
    const body = JSON.stringify(wire());
    const result = await worker.fetch(post(body), env);
    expect(result.status).toBe(201);
    const { id, expiresAt } = await result.json();
    expect(expiresAt - Date.now()).toBeCloseTo(7 * 86400000, -3);
    const request = new Request(`${origin}/api/replays/${id}`);
    const response = await worker.fetch(request, env);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.text()).toBe(body);
    expect(
      (
        await worker.fetch(new Request(`${origin}/replay/${id}`), env)
      ).headers.get('X-Robots-Tag'),
    ).toBe('noindex');
    rows.get(id)!.expires = Date.now() - 1;
    expect((await worker.fetch(request, env)).status).toBe(404);
    await worker.scheduled({}, env);
    expect(rows.size).toBe(0);
  });

  it('rejects malformed, cross-origin, oversized and rate-limited writes', async () => {
    const { env, prepare, limiter } = fixture();
    expect((await worker.fetch(post('{}'), env)).status).toBe(400);
    expect(
      (await worker.fetch(post('{}', 'https://example.org'), env)).status,
    ).toBe(403);
    expect(
      (await worker.fetch(post('x'.repeat(MAX_CLIP_BYTES + 1)), env)).status,
    ).toBe(413);
    limiter.mockResolvedValueOnce({ success: false });
    expect((await worker.fetch(post('{}'), env)).status).toBe(429);
    expect(prepare).not.toHaveBeenCalled();
  });
});

it('accepts a table goal and rejects an unsupported one', () => {
  const clip = switchyardDemo();
  expect(parseReplay({ ...clip, goal: 'drop-target-hit' }).goal).toBe(
    'drop-target-hit',
  );
  expect(() => parseReplay({ ...clip, goal: 'unknown' })).toThrow();
});
