import { shotGoals } from './goals';
import { BUILT_IN_TABLES } from '../boards/table-library';
import { advanceGameFrame } from '../game/advance-game';
import { createInitialGameState, type GameState } from '../game/game-state';
import type { InputState } from '../input/keyboard-input';
import {
  copyState,
  stateHash,
  type PlaytestArtifact,
} from '../playtest/artifact';
import { idle } from '../playtest/simulation';
import type { BoardDefinition } from '../types/board-definition';

export const REPLAY_VERSION = 1;
// Bump when built-in boards, game state, rules, or physics change replay results.
export const SIMULATION_VERSION = 4;
export const MAX_CLIP_SECONDS = 12;
export const MAX_CLIP_BYTES = 128 * 1024;

export interface ReplayFrames {
  initialState: GameState;
  frameDurations: number[];
  inputs: { frame: number; input: InputState }[];
}

export interface ReplayClip extends ReplayFrames {
  version: number;
  simulationVersion: number;
  tableId: string;
  retryFrame: number;
  goal?: string;
  finalHash: string;
}

export class ReplayTimeline {
  readonly times = [0];
  readonly liveFrames: boolean[];
  private readonly checkpoints: GameState[];
  private readonly frameInputs: InputState[] = [];
  readonly finalState: GameState;
  private lastRead?: { frame: number; state: GameState };

  constructor(
    readonly frames: ReplayFrames,
    private readonly board: BoardDefinition,
  ) {
    let state = copyState(frames.initialState);
    let input = idle;
    let change = 0;
    this.checkpoints = [state];
    this.liveFrames = [state.status === 'playing'];
    frames.frameDurations.forEach((dt, frame) => {
      if (frames.inputs[change]?.frame === frame)
        input = frames.inputs[change++].input;
      this.frameInputs.push(input);
      this.times.push(this.times[frame] + dt);
      state = advanceGameFrame(state, board, input, dt).state;
      this.liveFrames.push(state.status === 'playing');
      if (frame % 30 === 29) this.checkpoints.push(state);
    });
    this.finalState = state;
  }

  stateAt(frame: number): GameState {
    let index = Math.floor(frame / 30) * 30;
    let state = this.checkpoints[index / 30];
    if (
      this.lastRead &&
      this.lastRead.frame >= index &&
      this.lastRead.frame <= frame
    ) {
      index = this.lastRead.frame;
      state = this.lastRead.state;
    }
    for (; index < frame; index++) {
      state = advanceGameFrame(
        state,
        this.board,
        this.frameInputs[index],
        this.frames.frameDurations[index],
      ).state;
    }
    this.lastRead = { frame, state };
    return copyState(state);
  }

  inputAt(frame: number): InputState {
    return this.frameInputs[Math.max(0, frame - 1)] ?? idle;
  }

  frameAt(seconds: number): number {
    let low = 0;
    let high = this.times.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (this.times[mid] <= seconds) low = mid;
      else high = mid - 1;
    }
    return low;
  }

  clip(
    tableId: string,
    start: number,
    end: number,
    marker: number,
  ): ReplayClip {
    const inputs = this.frames.inputs
      .filter(({ frame }) => frame > start && frame < end)
      .map(({ frame, input }) => ({ frame: frame - start, input }));
    inputs.unshift({ frame: 0, input: this.frameInputs[start] });
    return {
      version: REPLAY_VERSION,
      simulationVersion: SIMULATION_VERSION,
      tableId,
      initialState: this.stateAt(start),
      frameDurations: this.frames.frameDurations.slice(start, end),
      inputs,
      retryFrame: marker - start,
      finalHash: replayStateHash(this.stateAt(end)),
    };
  }
}

export const timelineForRecording = (artifact: PlaytestArtifact) =>
  new ReplayTimeline(artifact, artifact.board);

export const replayTable = (id: string) =>
  BUILT_IN_TABLES.find((table) => table.id === id);

const plain = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const boundedTree = (value: unknown, depth = 0): boolean => {
  if (depth > 12) return false;
  if (typeof value === 'number')
    return Number.isFinite(value) && Math.abs(value) <= 1e12;
  if (typeof value === 'string') return value.length <= 128;
  if (value === null || typeof value === 'boolean') return true;
  if (Array.isArray(value))
    return (
      value.length <= 256 && value.every((item) => boundedTree(item, depth + 1))
    );
  return (
    plain(value) &&
    Object.keys(value).length <= 256 &&
    Object.entries(value).every(
      ([key, entry]) =>
        !['__proto__', 'constructor', 'prototype'].includes(key) &&
        boundedTree(entry, depth + 1),
    )
  );
};

const matches = (value: unknown, shape: unknown): boolean => {
  if (Array.isArray(shape))
    return (
      Array.isArray(value) &&
      value.length === shape.length &&
      shape.every((item, index) => matches(value[index], item))
    );
  if (plain(shape))
    return (
      plain(value) &&
      Object.entries(shape).every(([key, item]) => matches(value[key], item))
    );
  return shape === null
    ? value === null || typeof value === 'string'
    : typeof value === typeof shape;
};

export const parseReplay = (value: unknown): ReplayClip => {
  if (
    !plain(value) ||
    value.version !== REPLAY_VERSION ||
    value.simulationVersion !== SIMULATION_VERSION
  )
    throw new Error('This replay comes from an incompatible version.');
  const clip = value as unknown as ReplayClip;
  const table = replayTable(clip.tableId);
  const state = clip.initialState;
  const durations = clip.frameDurations;
  if (
    !table ||
    (clip.goal !== undefined && !shotGoals(table.board).has(clip.goal)) ||
    !Array.isArray(durations) ||
    durations.length > 2880 ||
    durations.some((dt) => typeof dt !== 'number' || !(dt > 0 && dt <= 0.1)) ||
    !Number.isInteger(clip.retryFrame) ||
    clip.retryFrame < 0 ||
    clip.retryFrame >= durations.length ||
    typeof clip.finalHash !== 'string' ||
    !/^[\da-f]{1,8}$/.test(clip.finalHash)
  )
    throw new Error('Invalid replay data.');
  const length = durations.reduce((total, dt) => total + dt, 0);
  if (length < 1 - 1e-8 || length > MAX_CLIP_SECONDS + 1e-8)
    throw new Error('Choose a clip between 1 and 12 seconds.');
  if (
    !Array.isArray(clip.inputs) ||
    clip.inputs[0]?.frame !== 0 ||
    clip.inputs.length > durations.length ||
    clip.inputs.some(
      (entry, index) =>
        !entry ||
        !Number.isInteger(entry.frame) ||
        entry.frame < 0 ||
        entry.frame >= durations.length ||
        (index > 0 && entry.frame <= clip.inputs[index - 1].frame) ||
        !matches(entry.input, idle) ||
        [entry.input.leftShortPressed, entry.input.rightShortPressed].some(
          (value) => value !== undefined && typeof value !== 'boolean',
        ),
    )
  )
    throw new Error('Invalid replay controls.');

  validateGameState(state, table.board);
  return clip;
};

export function validateGameState(state: GameState, board: BoardDefinition) {
  const template = createInitialGameState(board);
  const shape: Partial<GameState> = { ...template };
  delete shape.additionalBalls;
  delete shape.lockedBalls;
  if (
    !boundedTree(state) ||
    !matches(state, shape) ||
    !['waiting-launch', 'playing', 'game-over'].includes(state.status) ||
    !Array.isArray(state.additionalBalls) ||
    state.additionalBalls.length > 3 ||
    !Array.isArray(state.lockedBalls) ||
    state.lockedBalls.length > board.saucers.length
  )
    throw new Error('Invalid replay starting state.');
  if (
    state.spinners.some(
      (spinner) =>
        Math.abs(spinner.rotationProgress) >= 2 * Math.PI ||
        Math.abs(spinner.angularVelocity) > 10000,
    ) ||
    state.flippers.some(
      (flipper) =>
        Math.abs(flipper.angle) > 10 ||
        Math.abs(flipper.angularVelocity) > 1000,
    ) ||
    Math.hypot(state.tableNudge.offset.x, state.tableNudge.offset.y) > 100 ||
    Math.hypot(state.tableNudge.velocity.x, state.tableNudge.velocity.y) >
      10000 ||
    !['idle', 'attack', 'settle'].includes(state.tableNudge.phase) ||
    ![null, 'left', 'right', 'up'].includes(state.tableNudge.direction) ||
    Math.abs(state.plunger.pullback) > board.plunger.travel + 1 ||
    Math.abs(state.plunger.releaseSpeed) > 15000 ||
    !Object.values(state.rules.modes).every((mode) =>
      matches(mode, { timeRemainingMs: 0 }),
    )
  )
    throw new Error('Invalid replay device state.');

  const validBall = (ball: GameState['ball']) =>
    matches(ball, template.ball) &&
    (ball.stall === undefined ||
      (matches(ball.stall, { x: 0, y: 0, seconds: 0 }) &&
        ball.stall.seconds >= 0)) &&
    ball.radius === template.ball.radius &&
    ball.mass === template.ball.mass &&
    ball.momentOfInertia === template.ball.momentOfInertia &&
    Math.hypot(ball.linearVelocity.x, ball.linearVelocity.y) <= 15000 &&
    Math.hypot(ball.position.x, ball.position.y) <= 10000 &&
    Math.hypot(ball.angularVelocity.x, ball.angularVelocity.y) <= 10000 &&
    [ball.restingFlipper, ball.liveCatchFlipper].every(
      (index) =>
        index === undefined ||
        (Number.isInteger(index) && !!board.flippers[index]),
    ) &&
    (ball.capturedSaucer === undefined ||
      (Number.isInteger(ball.capturedSaucer) &&
        !!board.saucers[ball.capturedSaucer]));
  if (
    !validBall(state.ball) ||
    !state.additionalBalls.every(validBall) ||
    !state.lockedBalls.every(
      (lock) =>
        lock &&
        Number.isInteger(lock.saucerIndex) &&
        !!board.saucers[lock.saucerIndex] &&
        validBall(lock.ball),
    )
  )
    throw new Error('Invalid replay ball state.');
}

// Transcendental math can vary slightly across browser engines.
export const replayStateHash = (state: GameState): string =>
  stateHash(
    JSON.parse(
      JSON.stringify(state, (_key, value: unknown) =>
        typeof value === 'number' && !Number.isInteger(value)
          ? Math.round(value * 1e6) / 1e6
          : value,
      ),
    ) as GameState,
  );

export const verifiedTimeline = (clip: ReplayClip): ReplayTimeline => {
  const timeline = new ReplayTimeline(clip, replayTable(clip.tableId)!.board);
  if (
    replayStateHash(timeline.finalState) !== clip.finalHash ||
    !timeline.liveFrames[clip.retryFrame]
  )
    throw new Error('This replay could not be verified.');
  return timeline;
};
