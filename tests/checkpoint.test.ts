import { it, expect } from 'vitest';
import { BUILT_IN_TABLES } from '../src/boards/table-library';
import { createInitialGameState, cloneBallState } from '../src/game/game-state';
import { GameSummary } from '../src/game/game-summary';
import { Checkpoint } from '../src/app/checkpoint';
const table = BUILT_IN_TABLES[0];
it('round trips locks, live multiball and stats and removes finished games', () => {
  const save = new Checkpoint(table);
  const state = createInitialGameState(table.board);
  const summary = new GameSummary(table.board.themeId);
  summary.advance(12);
  const ball = cloneBallState(state.ball);
  ball.id = 2;
  state.lockedBalls = [{ ball, saucerIndex: 0 }];
  save.save(state, summary);
  expect(save.load()?.state).toEqual(state);
  state.lockedBalls = [];
  state.status = 'playing';
  state.additionalBalls = [ball];
  save.save(state, summary);
  expect(save.load()?.summary.longest).toBe(12);
  expect(save.load()?.state.additionalBalls).toEqual([ball]);
  state.status = 'game-over';
  save.save(state, summary);
  expect(save.load()).toBeUndefined();
});
it('ignores incompatible saves and unavailable storage', () => {
  const store = new Checkpoint(table);
  localStorage.setItem(
    'pinball.checkpoint.v1.' + table.id,
    JSON.stringify({ version: -1 }),
  );
  expect(store.load()).toBeUndefined();
  const blocked = new Checkpoint(table, () => {
    throw Error();
  });
  expect(blocked.load()).toBeUndefined();
  blocked.save(
    createInitialGameState(table.board),
    new GameSummary(table.board.themeId),
  );
});
