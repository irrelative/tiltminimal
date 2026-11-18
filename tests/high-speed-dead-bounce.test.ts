import { expect, it } from 'vitest';
import { alienStarTable as board } from '../src/boards/tables/alien-star';
import { advanceGameFrame } from '../src/game/advance-game';
import { createInitialGameState } from '../src/game/game-state';
import { PhysicsDebug } from '../src/game/physics-debug';
import { initializeRulesState } from '../src/game/rules-engine';
import { idleInput } from './helpers/game-fixture';

const dt = 1 / 120;

function passiveReturn(feed: 'upper playfield' | 'saucer') {
  let state = initializeRulesState(createInitialGameState(board), board);
  state.status = 'playing';
  state.launcherExited = true;
  if (feed === 'saucer') {
    const cup = board.saucers[0];
    state.ball.position = { x: cup.x, y: cup.y };
    state.ball.capturedSaucer = 0;
    state.saucers[0].occupied = true;
    state.saucers[0].holdSecondsRemaining = cup.holdSeconds;
  } else {
    state.ball.position = { x: board.flippers[1].x - 12, y: 740 };
  }
  const debug = new PhysicsDebug();
  debug.enabled = true;
  const impacts = [];
  for (let frame = 0; frame < 480; frame++) {
    debug.contacts = [];
    const result = debug.capture(dt, () =>
      advanceGameFrame(state, board, idleInput, dt),
    );
    state = result.state;
    if (state.status !== 'playing') break;
    for (const contact of debug.contacts) {
      const incoming = -(contact.impulse?.relativeNormalSpeed ?? 0);
      if (contact.collider?.kind !== 'flipper' || incoming < 35) continue;
      const velocity = { ...state.ball.linearVelocity };
      impacts.push({
        flipper: contact.collider.index,
        incoming,
        ratio:
          (velocity.x * contact.normal.x + velocity.y * contact.normal.y) /
          incoming,
        velocity,
        frame,
      });
    }
    if (impacts.length >= 2) break;
  }
  return impacts;
}

it('loses normal speed on a hard heel impact from high on Alien Star', () => {
  const [impact] = passiveReturn('upper playfield');
  expect(impact.flipper).toBe(1);
  expect(impact.incoming).toBeGreaterThan(1200);
  expect(impact.ratio).toBeGreaterThan(0.5);
  expect(impact.ratio).toBeLessThan(0.8);
});

it('carries the actual Alien Star saucer eject up and across the center on a dead bounce', () => {
  const [source, receiver] = passiveReturn('saucer');
  expect(source.flipper).toBe(0);
  expect(source.incoming).toBeGreaterThan(1200);
  expect(source.velocity.x).toBeGreaterThan(0);
  expect(source.velocity.y).toBeLessThan(-200);
  expect(receiver.flipper).toBe(1);
  expect(receiver.frame - source.frame).toBeLessThan(36);
});
