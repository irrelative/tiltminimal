import { expect, it } from 'vitest';
import { alienStarTable as board } from '../src/boards/tables/alien-star';
import { classicTable } from '../src/boards/tables/classic-table';
import { doubleCrossedTable } from '../src/boards/tables/double-crossed';
import type { BoardDefinition } from '../src/types/board-definition';
import { advanceGameFrame } from '../src/game/advance-game';
import { createInitialGameState } from '../src/game/game-state';
import { PhysicsDebug } from '../src/game/physics-debug';
import { initializeRulesState } from '../src/game/rules-engine';
import { createFallingSkill } from './helpers/flipper-skills';
import { idleInput } from './helpers/game-fixture';

function inlaneFeed(board: BoardDefinition, flipper: number) {
  const route = board.routes?.find(
    (route) =>
      route.id.includes('/inlane-') &&
      route.cradle?.pivot.x === board.flippers[flipper].x,
  );
  if (route?.start.type !== 'feed') throw new Error('Missing inlane feed');
  return route.start.position;
}

function leftInlaneCradle(board: BoardDefinition) {
  let state = initializeRulesState(createInitialGameState(board), board);
  state.status = 'playing';
  state.launcherExited = true;
  state.ball.position = { ...inlaneFeed(board, 0) };
  state.flippers[0].engaged = true;
  state.flippers[0].angle = board.flippers[0].activeAngle;
  for (let frame = 0; frame < 300; frame++)
    state = advanceGameFrame(
      state,
      board,
      { ...idleInput, leftPressed: true },
      1 / 120,
    ).state;
  expect(
    Math.hypot(state.ball.linearVelocity.x, state.ball.linearVelocity.y),
  ).toBeLessThan(5);
  expect(state.ball.restingFlipper).toBe(0);
  return state;
}

it.each([60, 120])(
  'lights the spinner with a held short flip at %i Hz',
  (hz) => {
    const initial = leftInlaneCradle(board);
    const debug = new PhysicsDebug();
    debug.enabled = true;
    const delay = Math.round(0.45 * hz);
    for (const seconds of [0.1, 0.25, 1]) {
      let state = initial;
      let leftStrike = false;
      const modeStarted = () => !!state.rules.modes['spinner-lit'];
      for (let frame = 0; frame < 2 * hz && !modeStarted(); frame++) {
        debug.contacts = [];
        const short = frame >= delay && frame < delay + seconds * hz;
        state = debug.capture(
          1 / hz,
          () =>
            advanceGameFrame(
              state,
              board,
              { ...idleInput, leftShortPressed: short },
              1 / hz,
            ).state,
        );
        leftStrike ||=
          short &&
          debug.contacts.some(
            (contact) =>
              contact.collider?.kind === 'flipper' &&
              contact.collider.index === 0 &&
              (contact.impulse?.normalImpulse ?? 0) > 5,
          );
        expect(
          debug.contacts.some(
            (contact) =>
              contact.collider?.kind === 'flipper' &&
              contact.collider.index === 1,
          ),
        ).toBe(false);
        expect(state.ball.position.y).toBeGreaterThan(900);
      }
      expect(leftStrike).toBe(true);
      expect(modeStarted()).toBe(true);
    }
  },
);

it.each([
  { table: classicTable, delay: 28 },
  { table: doubleCrossedTable, delay: 39 },
])(
  'short-flips into the opposite inlane on $table.name',
  ({ table, delay }) => {
    let state = leftInlaneCradle(table);
    const entry = inlaneFeed(table, 1);
    const debug = new PhysicsDebug();
    debug.enabled = true;
    let powered = false;
    let reached = false;
    for (let frame = 0; frame < 138 && !reached; frame++) {
      debug.contacts = [];
      const short = frame >= delay && frame < delay + 10;
      state = debug.capture(
        1 / 60,
        () =>
          advanceGameFrame(
            state,
            table,
            { ...idleInput, leftShortPressed: short },
            1 / 60,
          ).state,
      );
      powered ||=
        short &&
        debug.contacts.some(
          (contact) =>
            contact.collider?.kind === 'flipper' &&
            contact.collider.index === 0 &&
            (contact.impulse?.normalImpulse ?? 0) > 5,
        );
      expect(
        debug.contacts.some(
          (contact) =>
            contact.collider?.kind === 'flipper' &&
            contact.collider.index === 1,
        ),
      ).toBe(false);
      expect(state.ball.position.y).toBeGreaterThan(entry.y - 210);
      reached =
        powered &&
        Math.hypot(
          entry.x - state.ball.position.x,
          entry.y - state.ball.position.y,
        ) < 27;
    }
    expect(reached).toBe(true);
  },
);

it.each([60, 120])(
  'softens a near-heel drop catch for adjacent releases at %i Hz',
  (hz) => {
    const releaseFrames = hz === 60 ? [4, 5] : [8, 9, 10];
    function speedAfterContact(release: number) {
      let state = createFallingSkill(board, {
        skill: 'drop-catch',
        source: 0,
        speed: 600,
        delay: release,
        impactPosition: 0.2,
      });
      const debug = new PhysicsDebug();
      debug.enabled = true;
      for (let frame = 0; frame < hz / 2; frame++) {
        debug.contacts = [];
        state = debug.capture(
          1 / hz,
          () =>
            advanceGameFrame(
              state,
              board,
              { ...idleInput, leftPressed: frame < release },
              1 / hz,
            ).state,
        );
        if (
          debug.contacts.some(
            (contact) =>
              contact.collider?.kind === 'flipper' &&
              contact.collider.index === 0 &&
              (contact.impulse?.normalImpulse ?? 0) > 0,
          )
        ) {
          expect(frame).toBeGreaterThanOrEqual(release);
          expect(state.ball.liveCatchFlipper).toBeUndefined();
          return Math.hypot(
            state.ball.linearVelocity.x,
            state.ball.linearVelocity.y,
          );
        }
      }
      throw new Error('Ball never contacted the left flipper');
    }

    const early = speedAfterContact(1);
    expect(early).toBeGreaterThan(700);
    for (const frame of releaseFrames)
      expect(speedAfterContact(frame)).toBeLessThan(early * 0.45);
  },
);
