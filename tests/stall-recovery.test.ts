import { initializeRulesState } from '../src/game/rules-engine';
import { advanceGameFrame } from '../src/game/advance-game';
import { idle } from '../src/playtest/simulation';
import { expect, it } from 'vitest';
import { BUILT_IN_TABLES } from '../src/boards/table-library';
import { cloneBallState, createInitialGameState } from '../src/game/game-state';
import { recoverStalls } from '../src/game/stall-recovery';
import { scenarios } from '../src/playtest/scenarios';
import { investigateScenario } from '../src/playtest/investigation';
import { replayArtifact, stateHash } from '../src/playtest/artifact';
import { createPostPassCradle } from '../src/playtest/flipper-tactics';

const table = BUILT_IN_TABLES.find((t) => t.id === 'alien-star')!;
const { board } = table;
it('plays through the seeded Alien Star field trap and replays exactly', () => {
  const scenario = [...scenarios(table, 1979)].find(
    (s) => s.id === 'alien-star/game/7',
  )!;
  const { summary, artifact } = investigateScenario(table, scenario, 'test');
  expect(summary.findings).toEqual([]);
  expect(summary.seconds).toBeGreaterThan(20);
  expect(stateHash(replayArtifact(artifact))).toBe(artifact.finalHash);
});
it('returns just the stalled multiball participant without changing score, locks or turn', () => {
  const state = createInitialGameState(board);
  state.status = 'playing';
  state.score = 123;
  state.ball.position = { x: 100, y: 100 };
  const second = cloneBallState(state.ball);
  second.id = 2;
  second.position.x = 300;
  state.additionalBalls = [second];
  state.lockedBalls = [
    { ball: { ...cloneBallState(state.ball), id: 3 }, saucerIndex: 0 },
  ];
  state.ball.capturedSaucer = 0;
  const before = structuredClone(state);
  for (let i = 0; i < 190; i++) recoverStalls(state, board, 1 / 60);
  expect(state.additionalBalls).toHaveLength(1);
  expect(second.id).toBe(2);
  expect(second.position).toEqual(board.launchPosition);
  expect(second.linearVelocity.y).toBeLessThan(0);
  expect({ ...state, additionalBalls: [] }).toEqual({
    ...before,
    additionalBalls: [],
  });
});
it('ignores a waiting ball and a held cradle', () => {
  const lab = BUILT_IN_TABLES.find((t) => t.id === 'tactics-lab')!.board;
  for (const state of [
    createInitialGameState(lab),
    createPostPassCradle(lab, 0),
  ]) {
    const before = structuredClone(state);
    for (let i = 0; i < 300; i++) recoverStalls(state, lab, 1 / 60);
    expect(state).toEqual(before);
  }
});

it.each([436, 556])(
  'recovers the pinned Switchyard feed from y=%i despite residual velocity',
  (y) => {
    const board = BUILT_IN_TABLES.find((t) => t.id === 'switchyard')!.board;
    for (const hz of [60, 120]) {
      let state = initializeRulesState(createInitialGameState(board), board);
      state.status = 'playing';
      state.launcherExited = true;
      state.ball.position = { x: 796, y };
      let recovered = false;
      for (let frame = 0; frame < 6 * hz; frame++) {
        const result = advanceGameFrame(state, board, idle, 1 / hz);
        const next = result.state;
        if (
          next.ball.position.x === board.launchPosition.x &&
          next.ball.position.y === board.launchPosition.y
        ) {
          expect(result.events).toEqual([]);
          expect(next.status).toBe('playing');
          expect(next.score).toBe(state.score);
          expect(next.rules.currentBall).toBe(state.rules.currentBall);
          expect(next.ball.linearVelocity.y).toBeLessThan(0);
          recovered = true;
          break;
        }
        state = next;
      }
      expect(recovered).toBe(true);
    }
  },
);
