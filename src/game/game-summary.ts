import type { GameEvent } from './rules-types';
import type { BoardDefinition } from '../types/board-definition';

export class GameSummary {
  current = 0;
  longest = 0;
  bestShot = 0;
  jackpots = 0;
  previousBest?: number;
  constructor(readonly theme: BoardDefinition['themeId']) {}
  advance(seconds: number) {
    this.current += seconds;
    this.longest = Math.max(this.longest, this.current);
  }
  award(event: GameEvent, points: number, multi: boolean) {
    if (event.type === 'ball-drained') {
      this.current = 0;
      return;
    }
    if (!('index' in event)) return;
    this.bestShot = Math.max(this.bestShot, points);
    if (
      multi &&
      points >= 10000 &&
      (this.theme === 'switchyard' ||
        ((this.theme === 'just-one-more' || this.theme === 'double-crossed') &&
          event.type === 'saucer-captured'))
    )
      this.jackpots++;
  }
  describe(score: number) {
    const parts = [
      'Longest ball ' + this.longest.toFixed(1) + 's',
      'Best shot ' + this.bestShot.toLocaleString(),
    ];
    if (
      ['just-one-more', 'switchyard', 'double-crossed'].includes(
        this.theme ?? '',
      )
    )
      parts.push('Jackpots ' + this.jackpots);
    if (this.previousBest !== undefined) {
      const diff = score - this.previousBest;
      parts.push(
        diff === 0
          ? 'Matched personal best'
          : Math.abs(diff).toLocaleString() +
              (diff > 0 ? ' above' : ' below') +
              ' previous best',
      );
    }
    return parts.join(' · ');
  }
}
