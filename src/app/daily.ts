import { BUILT_IN_TABLES } from '../boards/table-library';

export function dailyChallenge(now = new Date()) {
  const rotation = BUILT_IN_TABLES.filter(
    (t) => !t.hiddenFromSelection && t.id !== 'tactics-lab',
  );
  const day = now.toISOString().slice(0, 10);
  const table =
    rotation[Math.floor(now.getTime() / 86400000) % rotation.length];
  return { day, table };
}
