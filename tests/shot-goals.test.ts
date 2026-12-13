import { expect, it } from 'vitest';
import { reachedGoal } from '../src/replay/goals';
it('checks only events and time from the current attempt', () => {
  expect(reachedGoal('survive', [], 9)).toBe(false);
  expect(reachedGoal('survive', [], 10)).toBe(true);
  expect(reachedGoal('survive', [{ type: 'ball-drained', tick: 1 }], 10)).toBe(
    false,
  );
  expect(
    reachedGoal(
      'drop-target-hit',
      [{ type: 'drop-target-hit', index: 1, tick: 1, score: 10 }],
      0,
    ),
  ).toBe(true);
});
