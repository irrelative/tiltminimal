import { tacticsLabTable as board } from '../boards/tables/tactics-lab';
import { createInitialGameState } from '../game/game-state';
import { PhysicsDebug } from '../game/physics-debug';
import { stepGameFrame } from '../game/physics-engine';
import { idle } from './simulation';

export function contactProfile() {
  return [
    { kind: 'guide', x: 404, y: 90, vx: 240, vy: -700 },
    { kind: 'post', x: 260, y: 1135, vx: -700, vy: 50 },
    { kind: 'flipper', x: 310, y: 1180, vx: 80, vy: 700 },
  ].map(({ kind, x, y, vx, vy }) => {
    const debug = new PhysicsDebug();
    debug.enabled = true;
    let state = createInitialGameState(board);
    state.status = 'playing';
    state.launcherExited = true;
    state.ball.position = { x, y };
    state.ball.linearVelocity = { x: vx, y: vy };
    state.ball.angularVelocity = { x: 12, y: -8 };
    const dt = 1 / 240;
    for (let frame = 1; frame <= 120; frame++) {
      state = debug.capture(dt, () =>
        stepGameFrame(state, board, idle, dt),
      ).state;
      const hit = debug.contacts.find(
        (c) => (c.impulse?.normalImpulse ?? 0) > 0,
      );
      if (!hit) continue;
      if (hit.collider?.kind !== kind)
        throw new Error('Unexpected contact before ' + kind);
      const { linearVelocity: v, angularVelocity: w } = state.ball;
      const round = (n: number) => Number(n.toFixed(3));
      return {
        kind,
        frame,
        angleDegrees: round((Math.atan2(v.y, v.x) * 180) / Math.PI),
        speed: round(Math.hypot(v.x, v.y)),
        spin: [round(w.x), round(w.y)],
      };
    }
    throw new Error('Missing ' + kind + ' contact');
  });
}
