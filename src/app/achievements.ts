import type { GameState } from '../game/game-state';

type Milestone = [string, (state: GameState) => boolean];
const milestones: Record<string, Milestone> = {
  'alien-star': [
    'Spell ALIEN',
    (s) => !!s.rules.playerValues['alien-completed'],
  ],
  'just-one-more': ['Finish FIX', (s) => s.rules.ballValues.fix === 15],
  'classic-table': ['Reach 3× bonus', (s) => s.rules.bonusMultiplier >= 3],
  andromeda: ['Clear the guard', (s) => !!s.dropTargets[6]?.isDown],
  'double-crossed': [
    'Complete both CROSS banks',
    (s) =>
      !!s.rules.ballValues['cross-left'] && !!s.rules.ballValues['cross-right'],
  ],
  'harlem-globetrotters': ['Reach 50,000', (s) => s.score >= 50000],
  'starlight-em': [
    'Light COMET and NOVA',
    (s) =>
      !!s.rules.ballValues['comet-lit'] && !!s.rules.ballValues['nova-lit'],
  ],
  switchyard: ['Finish the network', (s) => s.rules.ballValues.network === 31],
  'tactics-lab': [
    'Hold a live catch',
    (s) => s.ball.liveCatchFlipper !== undefined,
  ],
};

export function trackAchievements(id: string, host: HTMLElement) {
  const goals: Milestone[] = [milestones[id]];
  if (
    [
      'alien-star',
      'just-one-more',
      'andromeda',
      'double-crossed',
      'switchyard',
    ].includes(id)
  )
    goals.push(['Start multiball', (s) => s.additionalBalls.length > 0]);
  const key = 'pinball.achievements.v1.' + id;
  let mask = 0;
  try {
    mask = Number(localStorage.getItem(key)) | 0;
  } catch {
    /* Session only. */
  }
  const render = () => {
    host.textContent = goals
      .map(([label], i) => (mask & (1 << i) ? '✓ ' : '○ ') + label)
      .join(' · ');
  };
  render();
  return (state: GameState) => {
    if (state.status !== 'playing') return;
    const previous = mask;
    for (let i = 0; i < goals.length; i++)
      if (!(mask & (1 << i)) && goals[i][1](state)) mask |= 1 << i;
    if (previous === mask) return;
    render();
    try {
      localStorage.setItem(key, String(mask));
    } catch {
      /* Session only. */
    }
  };
}
