import type { BallState, GameState } from '../game/game-state';
import type { BoardDefinition } from '../types/board-definition';
import { getBoardTheme } from './board-themes';

export interface BallAppearance {
  showSpinMarker: boolean;
  showBallTrail: boolean;
}
const defaultBallAppearance: BallAppearance = {
  showSpinMarker: true,
  showBallTrail: true,
};

export const drawBall = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  state: GameState,
  appearance: BallAppearance = defaultBallAppearance,
): void => {
  drawBallState(context, board, state.ball, appearance);
};

export const drawBallState = (
  context: CanvasRenderingContext2D,
  board: BoardDefinition,
  ball: BallState,
  appearance: BallAppearance = defaultBallAppearance,
): void => {
  const theme = getBoardTheme(board.themeId);
  if (appearance.showBallTrail) drawBallMotionStreak(context, theme, ball);

  context.fillStyle = theme.ballFill;
  context.beginPath();
  context.arc(ball.position.x, ball.position.y, ball.radius, 0, Math.PI * 2);
  context.fill();
  if (appearance.showSpinMarker) drawBallSpinPips(context, ball);

  context.strokeStyle = theme.ballStroke;
  context.lineWidth = 2;
  context.stroke();
};

const drawBallMotionStreak = (
  context: CanvasRenderingContext2D,
  theme: ReturnType<typeof getBoardTheme>,
  ball: BallState,
): void => {
  const speed = Math.hypot(ball.linearVelocity.x, ball.linearVelocity.y);
  const minTrailSpeed = 80;

  if (speed <= minTrailSpeed) {
    return;
  }

  const trailRatio = Math.min(1, (speed - minTrailSpeed) / 1500);
  const direction = {
    x: ball.linearVelocity.x / speed,
    y: ball.linearVelocity.y / speed,
  };
  const headInset = ball.radius * 0.1;
  const tailLength = ball.radius * 1.4 + trailRatio * 64;
  const start = {
    x: ball.position.x - direction.x * (headInset + tailLength),
    y: ball.position.y - direction.y * (headInset + tailLength),
  };
  const end = {
    x: ball.position.x - direction.x * headInset,
    y: ball.position.y - direction.y * headInset,
  };
  const haloGradient = context.createLinearGradient(
    start.x,
    start.y,
    end.x,
    end.y,
  );
  const coreGradient = context.createLinearGradient(
    start.x,
    start.y,
    end.x,
    end.y,
  );

  haloGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
  haloGradient.addColorStop(
    0.45,
    `rgba(255, 255, 255, ${0.08 + trailRatio * 0.1})`,
  );
  haloGradient.addColorStop(
    1,
    `rgba(255, 255, 255, ${0.22 + trailRatio * 0.18})`,
  );
  coreGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
  coreGradient.addColorStop(
    0.6,
    `rgba(255, 252, 244, ${0.18 + trailRatio * 0.12})`,
  );
  coreGradient.addColorStop(
    1,
    `rgba(255, 255, 255, ${0.42 + trailRatio * 0.28})`,
  );

  context.save();
  context.globalCompositeOperation = 'screen';
  context.lineCap = 'round';

  context.strokeStyle = haloGradient;
  context.lineWidth = ball.radius * (1.45 + trailRatio * 0.5);
  context.shadowColor = theme.ballFill;
  context.shadowBlur = 12 + trailRatio * 12;
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.stroke();

  context.strokeStyle = coreGradient;
  context.lineWidth = ball.radius * (0.7 + trailRatio * 0.22);
  context.shadowBlur = 6 + trailRatio * 6;
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.stroke();
  context.restore();
};

const drawBallSpinPips = (
  context: CanvasRenderingContext2D,
  ball: BallState,
): void => {
  const radius = ball.radius;
  const speed = Math.hypot(ball.linearVelocity.x, ball.linearVelocity.y);
  const pipAlpha = 0.24 + Math.min(0.38, speed / 3600);
  const basePoint = rotateBallSurfacePoint(
    { x: 0.34, y: -0.28, z: 0.9 },
    ball.angularPosition,
  );

  drawBallSpinPip(context, ball, basePoint, radius, pipAlpha);
  drawBallSpinPip(
    context,
    ball,
    { x: -basePoint.x, y: -basePoint.y, z: -basePoint.z },
    radius,
    pipAlpha,
  );
};

const drawBallSpinPip = (
  context: CanvasRenderingContext2D,
  ball: BallState,
  point: { x: number; y: number; z: number },
  ballRadius: number,
  alpha: number,
): void => {
  if (point.z <= -0.08) {
    return;
  }

  const visibility = Math.max(0.12, (point.z + 1) / 2);
  const pipRadius = ballRadius * (0.12 + visibility * 0.1);
  const center = {
    x: ball.position.x + point.x * ballRadius * 0.74,
    y: ball.position.y + point.y * ballRadius * 0.74,
  };

  context.save();
  context.fillStyle = `rgba(20, 28, 40, ${alpha * visibility})`;
  context.beginPath();
  context.arc(center.x, center.y, pipRadius, 0, Math.PI * 2);
  context.fill();
  context.restore();
};

const rotateBallSurfacePoint = (
  point: { x: number; y: number; z: number },
  angularPosition: GameState['ball']['angularPosition'],
): { x: number; y: number; z: number } => {
  const cosX = Math.cos(angularPosition.x);
  const sinX = Math.sin(angularPosition.x);
  const cosY = Math.cos(angularPosition.y);
  const sinY = Math.sin(angularPosition.y);
  const afterX = {
    x: point.x,
    y: point.y * cosX - point.z * sinX,
    z: point.y * sinX + point.z * cosX,
  };

  return {
    x: afterX.x * cosY + afterX.z * sinY,
    y: afterX.y,
    z: -afterX.x * sinY + afterX.z * cosY,
  };
};
