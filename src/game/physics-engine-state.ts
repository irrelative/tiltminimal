import { resolveSpinnerInteractions, advanceSpinners } from './spinner-physics';
import type { InputState } from '../input/keyboard-input';
import type { BoardDefinition } from '../types/board-definition';
import type { GameState } from './game-state';
import { resetBall, cloneBallState } from './game-state';
import { resolveBallPairs, positionLockedBalls } from './multiball';
import { getSurfaceMaterial } from './materials';
import {
  getPlungerLaneBounds,
  hasPassedPlungerReturnGate,
} from './plunger-geometry';
import {
  constrainBallToLauncherLane,
  resolveGuideCollisions,
  resolvePlungerCollision,
  resolvePlungerGuideCollisions,
  resolveWallCollisions,
} from './physics-engine-boundaries';
import {
  resolveBumperCollisions,
  resolveDropTargetCollisions,
  resolvePostCollisions,
  resolveRolloverTriggers,
  resolveSaucerCaptures,
  resolveSlingshotCollisions,
  resolveStandupTargetCollisions,
} from './physics-engine-devices';
import {
  resolveFlipperCollisions,
  resolveRestingFlipperSupport,
} from './physics-engine-flippers';
import {
  getBallStepSeconds,
  type PhysicsStepResult,
} from './physics-engine-types';
import {
  advanceBallRotation,
  advanceElementStates,
  advanceFlipperFrame,
  advancePlungerFrame,
  advanceTableNudgeState,
  clonePlayingGameState,
  resolveOccupiedSaucer,
} from './physics-motion';
import { cloneRulesState, type GameEvent } from './rules-types';

export const stepWaitingLaunchState = (
  state: GameState,
  board: BoardDefinition,
  input: InputState,
  deltaSeconds: number,
): PhysicsStepResult => {
  const plungerFrame = advancePlungerFrame(state, board, input, deltaSeconds);
  const flipperFrame = advanceFlipperFrame(state, board, input, deltaSeconds);
  const events: GameEvent[] = [];
  const tableNudge = advanceTableNudgeState(
    state.tableNudge,
    board,
    input,
    deltaSeconds,
  );
  const next: GameState = {
    ...state,
    tick: state.tick + 1,
    status: 'waiting-launch',
    launcherExited: false,
    ball: {
      ...state.ball,
      position: {
        ...state.ball.position,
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
    },
    plunger: plungerFrame.next,
    tableNudge,
    flippers: flipperFrame.map((motion) => motion.next),
    additionalBalls: state.additionalBalls.map(cloneBallState),
    lockedBalls: state.lockedBalls.map((lock) => ({
      ...lock,
      ball: cloneBallState(lock.ball),
    })),
    saucers: state.saucers.map((saucer) => ({ ...saucer })),
    rules: cloneRulesState(state.rules),
  };

  positionLockedBalls(next, board);
  if (plungerFrame.surfaceVelocity.y >= 0) {
    return { state: next, events };
  }

  resolvePlungerCollision(next, board, plungerFrame, board.physics.solver);

  if (
    next.ball.linearVelocity.y < -24 ||
    next.ball.position.y < board.launchPosition.y - 2
  ) {
    next.status = 'playing';
    events.push({
      type: 'ball-launched',
      tick: next.tick,
    });
  } else {
    next.ball.position.x = board.launchPosition.x;
    next.ball.position.y = board.launchPosition.y;
    next.ball.linearVelocity.x = 0;
    next.ball.linearVelocity.y = 0;
    next.ball.angularVelocity.x = 0;
    next.ball.angularVelocity.y = 0;
  }

  return { state: next, events };
};

export const stepPlayingState = (
  state: GameState,
  board: BoardDefinition,
  input: InputState,
  deltaSeconds: number,
): PhysicsStepResult => {
  const events: GameEvent[] = [];
  const next = clonePlayingGameState(state, board);
  next.ball.launcherExited = next.launcherExited;
  next.ball.bumperContacts ??= next.bumpers.map((bumper) => bumper.touching);
  next.ball.rolloverContacts ??= next.rollovers.map(
    (rollover) => rollover.occupied,
  );
  let balls = [next.ball, ...next.additionalBalls];
  let nextId =
    Math.max(
      0,
      ...balls.map((ball) => ball.id ?? 0),
      ...next.lockedBalls.map((lock) => lock.ball.id ?? 0),
    ) + 1;
  const usedIds = new Set<number>();
  for (const ball of balls) {
    if (ball.id === undefined || usedIds.has(ball.id)) ball.id = nextId++;
    usedIds.add(ball.id);
  }
  let remainingSeconds = deltaSeconds;
  do {
    const stepSeconds = Math.min(
      ...balls.map((ball) =>
        getBallStepSeconds(ball, board.gravity, remainingSeconds),
      ),
    );
    remainingSeconds -= stepSeconds;
    next.tableNudge = advanceTableNudgeState(
      next.tableNudge,
      board,
      input,
      stepSeconds,
    );
    positionLockedBalls(next, board);
    const plungerFrame = advancePlungerFrame(next, board, input, stepSeconds);
    const flipperFrame = advanceFlipperFrame(next, board, input, stepSeconds);

    next.plunger = plungerFrame.next;
    next.flippers = flipperFrame.map((motion) => motion.next);

    advanceElementStates(next, stepSeconds);
    advanceSpinners(next, board, stepSeconds, events);

    const survivors = [];
    for (const ball of balls) {
      next.ball = ball;
      advanceBallRotation(ball, stepSeconds);
      next.launcherExited = ball.launcherExited ?? true;
      next.bumpers.forEach((bumper, i) => {
        bumper.touching = ball.bumperContacts?.[i] ?? false;
      });
      next.rollovers.forEach((rollover, i) => {
        rollover.occupied = ball.rolloverContacts?.[i] ?? false;
      });
      if (resolveOccupiedSaucer(next, board, stepSeconds)) {
        survivors.push(ball);
        continue;
      }

      next.ball.linearVelocity.y += board.gravity * stepSeconds;
      applyPlayfieldRollingResistance(next, board, stepSeconds);
      if (next.ball.restingFlipper !== undefined) {
        resolveRestingFlipperSupport(
          next,
          board,
          flipperFrame,
          board.physics.solver,
        );
      }
      next.ball.position.x += next.ball.linearVelocity.x * stepSeconds;
      next.ball.position.y += next.ball.linearVelocity.y * stepSeconds;

      if (hasExitedShooterLane(next, board)) {
        next.launcherExited = true;
      }

      resolveWallCollisions(next, board, board.physics.solver);
      resolvePlungerGuideCollisions(next, board, board.physics.solver);
      resolveGuideCollisions(next, board, board.physics.solver);
      resolvePostCollisions(next, board, board.physics.solver);
      resolvePlungerCollision(next, board, plungerFrame, board.physics.solver);
      resolvePlungerGuideCollisions(next, board, board.physics.solver);
      constrainBallToLauncherLane(next, board);
      const eventStart = events.length;
      resolveStandupTargetCollisions(next, board, board.physics.solver, events);
      resolveDropTargetCollisions(next, board, board.physics.solver, events);
      resolveSlingshotCollisions(next, board, board.physics.solver, events);
      resolveBumperCollisions(next, board, board.physics.solver, events);
      resolveFlipperCollisions(
        next,
        board,
        flipperFrame,
        stepSeconds,
        board.physics.solver,
      );
      resolveSaucerCaptures(next, board, events);
      resolveSpinnerInteractions(next, board, board.physics.solver);
      resolveRolloverTriggers(next, board, events);
      for (let i = eventStart; i < events.length; i++)
        events[i].ballId = ball.id;

      // A weak plunge that never crossed the gate is still the same ball.
      // Re-seat it for the next pull instead of leaving it in live-play state.
      if (
        balls.length === 1 &&
        board.plunger.returnGate &&
        !next.launcherExited &&
        !input.launchPressed &&
        next.plunger.pullback === 0 &&
        Math.abs(
          next.ball.position.x -
            board.launchPosition.x -
            next.tableNudge.offset.x,
        ) <= next.ball.radius &&
        Math.abs(
          next.ball.position.y -
            board.launchPosition.y -
            next.tableNudge.offset.y,
        ) <=
          next.ball.radius * 2 &&
        Math.hypot(next.ball.linearVelocity.x, next.ball.linearVelocity.y) < 40
      ) {
        next.status = 'waiting-launch';
        next.ball.position = { ...board.launchPosition };
        next.ball.linearVelocity = { x: 0, y: 0 };
        next.ball.angularVelocity = { x: 0, y: 0 };
      }

      if (
        next.ball.position.y - next.ball.radius >
        board.drainY + next.tableNudge.offset.y
      ) {
        // Remove individual balls without ending the turn or resetting devices.
        continue;
      }
      ball.launcherExited = next.launcherExited;
      ball.bumperContacts = next.bumpers.map((bumper) => bumper.touching);
      ball.rolloverContacts = next.rollovers.map(
        (rollover) => rollover.occupied,
      );
      survivors.push(ball);
    }
    if (balls.length > 1 && survivors.length <= 1)
      events.push({ type: 'multiball-ended', tick: next.tick });
    if (survivors.length === 0) {
      events.push({ type: 'ball-drained', tick: next.tick });
      return { state: resetBall(next, board), events };
    }
    balls = survivors;
    const separatedBalls = resolveBallPairs(balls);
    for (const ball of separatedBalls ?? []) {
      next.ball = ball;
      resolveWallCollisions(next, board, board.physics.solver);
    }
    next.ball = balls[0];
    next.additionalBalls = balls.slice(1);
    next.launcherExited = next.ball.launcherExited ?? true;
  } while (remainingSeconds > 1e-9);

  return {
    state: next,
    events,
  };
};

const hasExitedShooterLane = (
  state: GameState,
  board: BoardDefinition,
): boolean => {
  if (board.plunger.returnGate) {
    return hasPassedPlungerReturnGate(board, {
      x: state.ball.position.x - state.tableNudge.offset.x,
      y: state.ball.position.y - state.tableNudge.offset.y,
    });
  }
  const guideTopY = board.launchPosition.y - board.plunger.guideLength;
  const lane = getPlungerLaneBounds(board);

  return (
    state.ball.position.y + state.ball.radius < guideTopY ||
    state.ball.position.x < lane.minX - state.ball.radius * 2 ||
    state.ball.position.x > lane.maxX + state.ball.radius * 2
  );
};

export const applyPlayfieldRollingResistance = (
  state: GameState,
  board: BoardDefinition,
  deltaSeconds: number,
): void => {
  const material = getSurfaceMaterial(
    board.materials.playfield,
    board.surfaceMaterials,
  );
  const speed = Math.hypot(
    state.ball.linearVelocity.x,
    state.ball.linearVelocity.y,
  );

  if (speed > 0) {
    const deceleration = board.gravity * material.rollingResistance;
    const nextSpeed = Math.max(0, speed - deceleration * deltaSeconds);
    const scale = nextSpeed / speed;

    state.ball.linearVelocity.x *= scale;
    state.ball.linearVelocity.y *= scale;
  }

  const spinDamping = Math.max(
    0,
    1 - material.rollingResistance * 2 * deltaSeconds,
  );

  state.ball.angularVelocity.x *= spinDamping;
  state.ball.angularVelocity.y *= spinDamping;
};
