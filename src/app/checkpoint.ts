import type { BuiltInTable } from '../boards/table-library';
import type { GameState } from '../game/game-state';
import { GameSummary } from '../game/game-summary';
import { SIMULATION_VERSION, validateGameState } from '../replay/clip';

export class Checkpoint {
  private key: string;
  constructor(
    private table: BuiltInTable,
    private storage: () => Storage = () => window.localStorage,
  ) {
    this.key = 'pinball.checkpoint.v1.' + table.id;
  }
  load(): { state: GameState; summary: GameSummary } | undefined {
    try {
      const data = JSON.parse(this.storage().getItem(this.key) ?? 'null');
      if (
        !data ||
        data.version !== SIMULATION_VERSION ||
        data.state.status === 'game-over'
      )
        return;
      validateGameState(data.state, this.table.board);
      const summary = new GameSummary(this.table.board.themeId);
      for (const k of ['current', 'longest', 'bestShot', 'jackpots'] as const) {
        const value = data.summary[k];
        if (!Number.isFinite(value) || value < 0) return;
        summary[k] = value;
      }
      return { state: data.state, summary };
    } catch {
      return;
    }
  }
  save(state: GameState, summary: GameSummary) {
    try {
      if (state.status === 'game-over') {
        this.storage().removeItem(this.key);
        return;
      }
      if (
        state.status === 'waiting-launch' &&
        state.rules.currentBall === 1 &&
        !state.lockedBalls.length &&
        state.score === 0 &&
        summary.longest === 0
      )
        return;
      this.storage().setItem(
        this.key,
        JSON.stringify({ version: SIMULATION_VERSION, state, summary }),
      );
    } catch {
      /* Private browsing and quota failures leave live play available. */
    }
  }
}
