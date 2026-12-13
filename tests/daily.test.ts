import { expect, it } from 'vitest';
import { dailyChallenge } from '../src/app/daily';

it('uses the same public scoring table across time zones until midnight UTC', () => {
  const first = dailyChallenge(new Date('2026-12-12T00:00:00Z'));
  expect(dailyChallenge(new Date('2026-12-12T16:59:59-07:00'))).toEqual(first);
  expect(dailyChallenge(new Date('2026-12-13T00:00:00Z')).table.id).not.toBe(
    first.table.id,
  );
  for (let i = 0; i < 14; i++) {
    const { table } = dailyChallenge(new Date(Date.UTC(2026, 11, i + 1)));
    expect(table.hiddenFromSelection).toBeFalsy();
    expect(table.id).not.toBe('tactics-lab');
  }
});
