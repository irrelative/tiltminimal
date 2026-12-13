import { expect, it } from 'vitest';
import { nextObjective } from '../src/game/objective';
import { BUILT_IN_TABLES } from '../src/boards/table-library';
import { createInitialGameState } from '../src/game/game-state';
import { initializeRulesState } from '../src/game/rules-engine';
it.each(BUILT_IN_TABLES)(
  'shows a live objective and clears it on drain for $id',
  ({ board }) => {
    const state = initializeRulesState(createInitialGameState(board), board);
    state.status = 'playing';
    expect(nextObjective(board, state)).toBeTruthy();
    state.status = 'waiting-launch';
    expect(nextObjective(board, state)).toBe('');
  },
);
it('advances from guard through release and multiball', () => {
  const board = BUILT_IN_TABLES.find((t) => t.id === 'andromeda')!.board;
  const state = createInitialGameState(board);
  state.status = 'playing';
  state.dropTargets[6].isDown = true;
  expect(nextObjective(board, state)).toContain('exposed');
  state.lockedBalls.push({ ball: state.ball, saucerIndex: 0 });
  expect(nextObjective(board, state)).toContain('RELEASE');
  state.additionalBalls.push(state.lockedBalls.pop()!.ball);
  expect(nextObjective(board, state)).toContain('double');
});
