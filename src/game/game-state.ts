import type { BoardDefinition } from '../types/board-definition';
import {
  cloneRulesState,
  createInitialRulesState,
  type RulesState,
} from './rules-types';

export interface Vector2 {
  x: number;
  y: number;
}

export interface BallState {
  stall?: { x: number; y: number; seconds: number };
  /** Stable within a turn, including lock/release and primary-ball promotion. */
  id?: number;
  /** Continuous top-face contact following a timed end-of-stroke catch. */
  liveCatchFlipper?: number;
  /** Previous held-face contact, used to solve support before integrating position. */
  restingFlipper?: number;
  capturedSaucer?: number;
  launcherExited?: boolean;
  bumperContacts?: boolean[];
  rolloverContacts?: boolean[];
  spinnerContacts?: boolean[];
  position: Vector2;
  linearVelocity: Vector2;
  angularVelocity: Vector2;
  angularPosition: Vector2;
  radius: number;
  mass: number;
  momentOfInertia: number;
}

export interface FlipperState {
  engaged: boolean;
  angle: number;
  angularVelocity: number;
}

export interface PlungerState {
  pullback: number;
  releaseSpeed: number;
}

export interface StandupTargetState {
  cooldownSeconds: number;
}

export interface DropTargetState {
  isDown: boolean;
}

export interface SaucerState {
  occupied: boolean;
  holdSecondsRemaining: number;
}

export interface SpinnerState {
  angle: number;
  angularVelocity: number;
  /** Signed travel toward the next completed revolution. */
  rotationProgress: number;
  drivingBallId?: number;
}

export interface SlingshotState {
  cooldownSeconds: number;
  compression: number;
}

export interface BumperState {
  touching: boolean;
  cooldownSeconds: number;
}

export interface RolloverState {
  occupied: boolean;
  lit: boolean;
}

export type TableNudgeDirection = 'left' | 'right' | 'up';
export type TableNudgePhase = 'idle' | 'attack' | 'settle';

export interface TableNudgeState {
  offset: Vector2;
  velocity: Vector2;
  phase: TableNudgePhase;
  direction: TableNudgeDirection | null;
  phaseElapsedSeconds: number;
  cooldownSeconds: number;
  leftHeld: boolean;
  rightHeld: boolean;
  upHeld: boolean;
}

export interface GameState {
  ball: BallState;
  additionalBalls: BallState[];
  lockedBalls: { ball: BallState; saucerIndex: number }[];
  // Once a launch reaches live play, the shooter lane behaves as a one-way exit.
  launcherExited: boolean;
  score: number;
  tick: number;
  status: 'waiting-launch' | 'playing' | 'game-over';
  plunger: PlungerState;
  tableNudge: TableNudgeState;
  flippers: FlipperState[];
  bumpers: BumperState[];
  standupTargets: StandupTargetState[];
  dropTargets: DropTargetState[];
  saucers: SaucerState[];
  spinners: SpinnerState[];
  slingshots: SlingshotState[];
  rollovers: RolloverState[];
  rules: RulesState;
}

export const createInitialGameState = (board: BoardDefinition): GameState => ({
  ball: createBallState(board),
  additionalBalls: [],
  lockedBalls: [],
  launcherExited: false,
  score: 0,
  tick: 0,
  status: 'waiting-launch',
  plunger: createPlungerState(),
  tableNudge: createTableNudgeState(),
  flippers: board.flippers.map(createFlipperState),
  bumpers: board.bumpers.map(() => ({ touching: false, cooldownSeconds: 0 })),
  standupTargets: board.standupTargets.map(createStandupTargetState),
  dropTargets: board.dropTargets.map(createDropTargetState),
  saucers: board.saucers.map(createSaucerState),
  spinners: board.spinners.map(createSpinnerState),
  slingshots: board.slingshots.map(createSlingshotState),
  rollovers: board.rollovers.map(createRolloverState),
  rules: createInitialRulesState(),
});

export const resetBall = (
  state: GameState,
  board: BoardDefinition,
): GameState => ({
  ...state,
  ball: createBallState(board),
  additionalBalls: [],
  lockedBalls: [],
  launcherExited: false,
  status: 'waiting-launch',
  plunger: createPlungerState(),
  tableNudge: createTableNudgeState(),
  flippers: board.flippers.map(createFlipperState),
  bumpers: board.bumpers.map(() => ({ touching: false, cooldownSeconds: 0 })),
  standupTargets: board.standupTargets.map(createStandupTargetState),
  dropTargets: board.dropTargets.map(createDropTargetState),
  saucers: board.saucers.map(createSaucerState),
  spinners: board.spinners.map(createSpinnerState),
  slingshots: board.slingshots.map(createSlingshotState),
  rollovers: board.rollovers.map(createRolloverState),
  rules: cloneRulesState(state.rules),
});

export const createBallState = (board: BoardDefinition): BallState => {
  const radius = board.ball.radius;
  const mass = board.ball.mass;

  return {
    id: 0,
    position: {
      x: board.launchPosition.x,
      y: board.launchPosition.y,
    },
    linearVelocity: {
      x: 0,
      y: 0,
    },
    angularVelocity: {
      x: 0,
      y: 0,
    },
    angularPosition: {
      x: 0,
      y: 0,
    },
    radius,
    mass,
    momentOfInertia: getSolidSphereMomentOfInertia(mass, radius),
  };
};

export const getSolidSphereMomentOfInertia = (
  mass: number,
  radius: number,
): number => (2 / 5) * mass * radius * radius;

const createFlipperState = (
  flipper: BoardDefinition['flippers'][number],
): FlipperState => ({
  engaged: false,
  angle: flipper.restingAngle,
  angularVelocity: 0,
});

const createPlungerState = (): PlungerState => ({
  pullback: 0,
  releaseSpeed: 0,
});

const createTableNudgeState = (): TableNudgeState => ({
  offset: {
    x: 0,
    y: 0,
  },
  velocity: {
    x: 0,
    y: 0,
  },
  phase: 'idle',
  direction: null,
  phaseElapsedSeconds: 0,
  cooldownSeconds: 0,
  leftHeld: false,
  rightHeld: false,
  upHeld: false,
});

const createStandupTargetState = (): StandupTargetState => ({
  cooldownSeconds: 0,
});

const createDropTargetState = (): DropTargetState => ({
  isDown: false,
});

const createSaucerState = (): SaucerState => ({
  occupied: false,
  holdSecondsRemaining: 0,
});

const createSpinnerState = (): SpinnerState => ({
  angle: 0,
  angularVelocity: 0,
  rotationProgress: 0,
});

const createSlingshotState = (): SlingshotState => ({
  cooldownSeconds: 0,
  compression: 0,
});

const createRolloverState = (): RolloverState => ({
  occupied: false,
  lit: false,
});

export const cloneBallState = (ball: BallState): BallState => ({
  ...ball,
  position: { ...ball.position },
  linearVelocity: { ...ball.linearVelocity },
  angularVelocity: { ...ball.angularVelocity },
  angularPosition: { ...ball.angularPosition },
  bumperContacts: ball.bumperContacts?.slice(),
  rolloverContacts: ball.rolloverContacts?.slice(),
  spinnerContacts: ball.spinnerContacts?.slice(),
});
