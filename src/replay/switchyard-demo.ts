import { switchyardTable as board } from '../boards/tables/switchyard';
import { createInitialGameState } from '../game/game-state';
import { initializeRulesState } from '../game/rules-engine';
import { idle } from '../playtest/simulation';
import { ReplayTimeline } from './clip';

/** A return down the left rail sets up a shot through the Cargo targets. */
export function switchyardDemo() {
  const initialState = initializeRulesState(
    createInitialGameState(board),
    board,
  );
  initialState.status = 'playing';
  initialState.launcherExited = true;
  initialState.ball.position = { x: 190, y: 800 };
  const timeline = new ReplayTimeline(
    {
      initialState,
      frameDurations: Array.from({ length: 325 }, () => 1 / 120),
      inputs: [
        { frame: 0, input: idle },
        { frame: 135, input: { ...idle, leftPressed: true } },
        { frame: 165, input: idle },
      ],
    },
    board,
  );
  return timeline.clip('switchyard', 0, 325, 15);
}
