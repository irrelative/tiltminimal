import { expect, it } from 'vitest';
import { BUILT_IN_TABLES } from '../src/boards/table-library';
import { createInitialGameState } from '../src/game/game-state';
import { baseline, GameSample } from '../src/playtest/game-baseline';

it('excludes launch waits and records turn-ending drains, locks and multiball separately', () => {
  const { board, id } = BUILT_IN_TABLES[0],
    state = createInitialGameState(board),
    sample = new GameSample();
  sample.observe(state, state, [], 10, board);
  state.status = 'playing';
  state.ball.position.x = 0;
  state.lockedBalls = [{ ball: state.ball, saucerIndex: 0 }];
  sample.observe(state, state, [], 2, board);
  expect(sample.qualified).toBe(true);
  expect(sample.started).toBe(false);
  state.additionalBalls = [state.ball];
  sample.observe(
    state,
    state,
    [{ type: 'multiball-ended', tick: 1 }],
    1,
    board,
  );
  state.additionalBalls = [];
  sample.observe(state, state, [{ type: 'ball-drained', tick: 2 }], 2, board);
  expect(sample.turns).toEqual([{ lane: 'left', seconds: 5 }]);
  const report = baseline(id, [
    {
      id: id + '/game/0',
      game: sample,
      seed: 4,
      suite: 'game',
      frames: 1,
      seconds: 5,
      outcome: 'time-limit',
      maxSpeed: 0,
      hits: [],
      findings: [],
    },
  ]);
  expect(report).toMatchObject({
    completed: 0,
    earlyDrains: 1,
    left: 1,
    right: 0,
    multiball: 1,
    seeds: [4],
  });
  expect(Object.values(report.shotRates)).toContain(0);
});
