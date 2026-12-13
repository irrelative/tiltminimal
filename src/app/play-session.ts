import { Checkpoint } from './checkpoint';
import { createGameAnalytics } from './analytics';
import { createGameScoreRecorder } from './high-scores';
import type { BuiltInTable } from '../boards/table-library';
import { cloneBoardDefinition } from '../boards/board-codec';
import type { GameAudio } from '../audio/game-audio';
import { createInitialGameState, type GameState } from '../game/game-state';
import { GameLoop } from '../game/game-loop';
import { PlayInput, type InputSource } from '../input/keyboard-input';
import type { CanvasRenderer } from '../render/canvas-renderer';

interface StartStandalonePlaySessionOptions {
  activeTable: BuiltInTable;
  daily?: boolean;
  canvas: HTMLCanvasElement;
  shortFlipButtons?: Readonly<Record<'left' | 'right', HTMLButtonElement>>;
  renderer: CanvasRenderer;
  gameAudio: GameAudio;
  modeTitle: HTMLElement;
  onGameOver?: (score: number, loop: GameLoop) => void;
  onStateChange?: (state: GameState, loop: GameLoop) => void;
  playDebugStatus: HTMLElement;
  playDebugPosition: HTMLElement;
  playDebugVelocity: HTMLElement;
  playDebugSpin: HTMLElement;
}

export const startStandalonePlaySession = ({
  activeTable,
  daily,
  canvas,
  shortFlipButtons,
  renderer,
  gameAudio,
  modeTitle,
  onGameOver,
  onStateChange,
  playDebugStatus,
  playDebugPosition,
  playDebugVelocity,
  playDebugSpin,
}: StartStandalonePlaySessionOptions): {
  input: InputSource;
  loop: GameLoop;
  excludeAnalytics: () => void;
  renderDebug: () => void;
} => {
  const board = cloneBoardDefinition(activeTable.board);
  const input = new PlayInput(canvas, shortFlipButtons);
  const loop = new GameLoop(
    createInitialGameState(board),
    board,
    input,
    renderer,
    gameAudio,
  );

  modeTitle.textContent = board.name;
  const analytics = createGameAnalytics(activeTable.id);
  const checkpoint = daily ? undefined : new Checkpoint(activeTable);
  const saved = checkpoint?.load();
  if (saved) {
    loop.restore(saved.state, saved.summary);
    analytics.exclude();
  }
  const recordScore = createGameScoreRecorder((score) =>
    onGameOver?.(score, loop),
  );
  let latest: GameState;
  let nextSave = 0;
  const save = () => checkpoint?.save(latest, loop.summary);
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  loop.setOnStateChange((nextState) => {
    if (!daily)
      analytics.observe(
        nextState,
        loop.suspended || loop.debug.paused || document.hidden,
        loop.debug.enabled,
      );
    const previous = latest?.status;
    latest = nextState;
    if (
      previous !== nextState.status ||
      (latest.status === 'playing' &&
        !loop.suspended &&
        performance.now() >= nextSave)
    ) {
      save();
      nextSave = performance.now() + 5000;
    }
    recordScore(nextState);
    onStateChange?.(nextState, loop);
  });
  const renderDebug = () => {
    const nextState = latest;
    playDebugStatus.textContent = `${nextState.status} · Ball ${nextState.rules.currentBall}/${nextState.rules.ballsPerGame} · Score ${nextState.score}${nextState.additionalBalls.length || nextState.lockedBalls.length ? ` · ${nextState.status === 'playing' ? 1 + nextState.additionalBalls.length : 0} live / ${nextState.lockedBalls.length} locked` : ''}`;
    playDebugPosition.textContent = formatVector2(
      nextState.ball.position.x,
      nextState.ball.position.y,
    );
    playDebugVelocity.textContent = formatVector2(
      nextState.ball.linearVelocity.x,
      nextState.ball.linearVelocity.y,
    );
    playDebugSpin.textContent = formatVector2(
      nextState.ball.angularVelocity.x,
      nextState.ball.angularVelocity.y,
    );
  };
  loop.start();

  return {
    input,
    loop,
    renderDebug,
    excludeAnalytics: analytics.exclude,
  };
};

const formatVector2 = (x: number, y: number): string =>
  `${Math.round(x)}, ${Math.round(y)}`;
