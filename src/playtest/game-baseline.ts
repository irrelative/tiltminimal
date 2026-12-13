import type { GameState } from '../game/game-state';
import type { GameEvent } from '../game/rules-types';
import type { BoardDefinition } from '../types/board-definition';
import { BUILT_IN_TABLES } from '../boards/table-library';
import type { RunSummary } from './investigation';

export class GameSample {
  turns: { seconds: number; lane: 'left' | 'right' | 'center' }[] = [];
  score = 0;
  qualified = false;
  started = false;
  #elapsed = 0;
  observe(
    before: GameState,
    after: GameState,
    events: GameEvent[],
    dt: number,
    board: BoardDefinition,
  ) {
    this.score = after.score;
    this.started ||= after.additionalBalls.length > 0;
    this.qualified ||= this.started || after.lockedBalls.length > 0;
    if (before.status === 'playing') this.#elapsed += dt;
    if (!events.some((e) => e.type === 'ball-drained')) return;
    const x = before.ball.position.x - before.tableNudge.offset.x;
    const [left, right] = board.flippers;
    this.turns.push({
      seconds: Number(this.#elapsed.toFixed(6)),
      lane: x < left.x ? 'left' : x > right.x ? 'right' : 'center',
    });
    this.#elapsed = 0;
  }
}

export function baseline(table: string, summaries: RunSummary[]) {
  const games = summaries.filter(
    (s) => s.id.startsWith(table + '/game/') && s.game,
  );
  const turns = games.flatMap((s) => s.game!.turns);
  const board = BUILT_IN_TABLES.find((t) => t.id === table)!.board;
  const shots = Object.entries({
    'bumper-hit': board.bumpers,
    'standup-target-hit': board.standupTargets,
    'drop-target-hit': board.dropTargets,
    'saucer-captured': board.saucers,
    'spinner-spin': board.spinners,
    'rollover-hit': board.rollovers,
    'slingshot-hit': board.slingshots,
  }).flatMap(([kind, devices]) => devices.map((_, i) => kind + ':' + i));
  return {
    table,
    strategy: 'createTableController@60Hz',
    seeds: games.map((s) => s.seed),
    completed: games.filter((s) => s.outcome === 'game-over').length,
    scores: games.map((s) => s.game!.score).sort((a, b) => a - b),
    lifetimes: turns.map((t) => t.seconds),
    earlyDrains: turns.filter((t) => t.seconds <= 5).length,
    left: turns.filter((t) => t.lane === 'left').length,
    right: turns.filter((t) => t.lane === 'right').length,
    qualified: games.filter((s) => s.game!.qualified).length,
    multiball: games.filter((s) => s.game!.started).length,
    shotRates: Object.fromEntries(
      shots.map((shot) => [
        shot,
        games.filter((s) => s.hits.includes(shot)).length / games.length,
      ]),
    ),
  };
}
