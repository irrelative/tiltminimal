import type { GameState } from '../game/game-state';
import type { BoardDefinition } from '../types/board-definition';
import { advanceGameFrame } from '../game/advance-game';
import { clampFrameDeltaSeconds } from '../game/physics-engine-types';
import { PlayInput } from '../input/keyboard-input';
import type { CanvasRenderer } from '../render/canvas-renderer';
import { idle } from '../playtest/simulation';
import { reachedGoal, shotGoals } from '../replay/goals';

// This loop owns only its clone. It never invokes live session observers.
export function practiceShot(
  canvas: HTMLCanvasElement,
  renderer: CanvasRenderer,
  board: BoardDefinition,
  initial: GameState,
  status: HTMLElement,
  goal?: string,
) {
  let state = structuredClone(initial);
  const input = new PlayInput(canvas);
  const hint = 'Use ← / → or hold the lower corners to flip.';
  status.textContent = goal ? (shotGoals(board).get(goal) ?? hint) : hint;
  canvas.classList.add('replay-live');
  canvas.tabIndex = 0;
  input.connect();
  input.reset();
  canvas.focus();
  let elapsed = 0,
    previous = performance.now(),
    raf = 0;
  renderer.renderGame(board, state, idle);
  const stop = () => {
    cancelAnimationFrame(raf);
    input.disconnect();
    canvas.classList.remove('replay-live');
  };
  const tick = (now: number) => {
    const controls = input.getState();
    const dt = clampFrameDeltaSeconds((now - previous) / 1000);
    previous = now;
    const result = advanceGameFrame(state, board, controls, dt);
    if (state.status === 'playing') elapsed += dt;
    if (state.status !== result.state.status)
      status.textContent =
        result.state.status === 'waiting-launch'
          ? 'Hold ↑ then release, or swipe down on the right.'
          : hint;
    state = result.state;
    renderer.renderGame(board, state, controls);
    if (goal && reachedGoal(goal, result.events, elapsed)) {
      stop();
      status.textContent = 'Goal complete! Try again to repeat the shot.';
    } else if (
      result.events.some((e) => e.type === 'ball-drained') ||
      state.status === 'game-over'
    ) {
      stop();
      status.textContent = goal
        ? 'Ball ended before the goal. Try again.'
        : 'Ball ended. Retry the shot or watch the replay.';
    } else raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return stop;
}
