import { expect, it } from 'vitest';
import { GameSummary } from '../src/game/game-summary';
it('separates turns, ignores drain bonuses and compares against the prior best', () => {
  const stats = new GameSummary('switchyard');
  stats.advance(7);
  stats.award({ type: 'ball-drained', tick: 1 }, 50000, false);
  stats.advance(3);
  stats.award(
    { type: 'saucer-captured', index: 0, tick: 2, score: 1000 },
    10000,
    true,
  );
  stats.previousBest = 70000;
  expect(stats.describe(60000)).toContain('Longest ball 7.0s');
  expect(stats.bestShot).toBe(10000);
  expect(stats.jackpots).toBe(1);
  expect(stats.describe(60000)).toContain('below previous best');
  expect(stats.describe(75000)).toContain('above previous best');
});
