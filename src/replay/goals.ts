import type { BoardDefinition } from '../types/board-definition';
import type { GameEvent } from '../game/rules-types';

export function shotGoals(board: BoardDefinition) {
  const choices = new Map<string, string>();
  if (board.standupTargets.length)
    choices.set('standup-target-hit', 'Hit a standup target');
  if (board.dropTargets.length)
    choices.set('drop-target-hit', 'Knock down a drop target');
  if (board.saucers.length) choices.set('saucer-captured', 'Land in a saucer');
  if (board.spinners.length)
    choices.set('spinner-spin', 'Complete a spinner revolution');
  if (board.bumpers.length) choices.set('bumper-hit', 'Hit a bumper');
  choices.set('survive', 'Keep the ball in play for 10 seconds');
  return choices;
}
export function reachedGoal(
  goal: string,
  events: GameEvent[],
  elapsed: number,
) {
  return goal === 'survive'
    ? elapsed >= 10 && !events.some((e) => e.type === 'ball-drained')
    : events.some((e) => e.type === goal);
}
