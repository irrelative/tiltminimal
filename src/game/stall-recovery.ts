import type { BoardDefinition } from '../types/board-definition';
import { sampleFlipperProfile } from './flipper-geometry';
import type { GameState } from './game-state';

// Only called on the newly stepped state. Keep the clock on the physical
// ball so promotion, snapshots and replays preserve the observation window.
export function recoverStalls(
  state: GameState,
  board: BoardDefinition,
  seconds: number,
) {
  if (state.status !== 'playing' || seconds <= 0) return;
  const live = [state.ball, ...state.additionalBalls];
  for (const ball of live) {
    const { x, y } = ball.position;
    if (
      ball.capturedSaucer !== undefined ||
      // A guide can cancel every step while the solver retains a small
      // velocity. Use this only as a broad filter, then measure displacement.
      Math.hypot(ball.linearVelocity.x, ball.linearVelocity.y) >=
        ball.radius * 2 ||
      board.flippers.some((f, i) => {
        if (!state.flippers[i].engaged) return false;
        const profile = sampleFlipperProfile(
          ball.position,
          f,
          state.flippers[i].angle,
        );
        return profile.distance <= profile.radius + ball.radius + 2;
      })
    ) {
      if (ball.stall) delete ball.stall;
      continue;
    }
    const prev = ball.stall;
    if (!prev || Math.hypot(x - prev.x, y - prev.y) > ball.radius / 4) {
      ball.stall = { x, y, seconds: 0 };
      continue;
    }
    ball.stall = { ...prev, seconds: prev.seconds + seconds };
    if (ball.stall.seconds < 3 || state.tableNudge.phase !== 'idle') continue;
    const spawn = board.launchPosition;
    if (
      live.some(
        (other) =>
          other !== ball &&
          Math.hypot(other.position.x - spawn.x, other.position.y - spawn.y) <
            ball.radius * 4,
      )
    )
      continue;
    delete ball.stall;
    delete ball.liveCatchFlipper;
    delete ball.restingFlipper;
    ball.position = { ...spawn };
    ball.linearVelocity = {
      x: 0,
      y: -board.physics.plunger.maxReleaseSpeed * 1.6,
    };
    ball.angularVelocity = { x: 0, y: 0 };
    ball.launcherExited = false;
    ball.bumperContacts = board.bumpers.map(() => false);
    ball.rolloverContacts = board.rollovers.map(() => false);
    ball.spinnerContacts = board.spinners.map(() => false);
    if (ball === state.ball) state.launcherExited = false;
  }
}
