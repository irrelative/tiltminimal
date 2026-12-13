import { expect, it } from 'vitest';
import { trackAchievements } from '../src/app/achievements';
import { switchyardDemo } from '../src/replay/switchyard-demo';
import { verifiedTimeline } from '../src/replay/clip';

it('unlocks live milestones once and restores them per table', () => {
  localStorage.clear();
  const host = document.createElement('p');
  const observe = trackAchievements('switchyard', host);
  const timeline = verifiedTimeline(switchyardDemo());
  timeline.stateAt(200);
  expect(localStorage.length).toBe(0);
  const state = timeline.stateAt(15);
  state.rules.ballValues.network = 31;
  state.additionalBalls.push(structuredClone(state.ball));
  observe(state);
  expect(host.textContent).toContain('✓ Start multiball');
  trackAchievements('switchyard', host);
  expect(host.textContent).toContain('✓ Finish the network');
  trackAchievements('alien-star', host);
  expect(host.textContent).not.toContain('✓');
});
