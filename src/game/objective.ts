import type { BoardDefinition } from '../types/board-definition';
import type { GameState } from './game-state';

export function nextObjective(
  board: BoardDefinition,
  state: GameState,
): string {
  if (state.status !== 'playing') return '';
  const {
    ballValues: b,
    playerValues: p,
    machineValues: m,
    modes,
  } = state.rules;
  const multi = state.additionalBalls.length > 0;
  switch (board.themeId) {
    case 'alien-star':
      if (multi)
        return modes['spinner-lit']
          ? 'Rip the lit spinner'
          : 'Light the spinner via the right inlane';
      return p['lock-lit']
        ? 'Shoot the left lock'
        : 'Complete the ALIEN standups';
    case 'just-one-more':
      if (multi)
        return b.jackpots === 3
          ? 'Collect the NEW PIN DAY jackpot'
          : 'Spin both spinners for jackpot';
      return b.play !== 3
        ? 'Spin both PLAY spinners'
        : b.fix !== 15
          ? 'Finish the FIX targets'
          : 'Lock at NEW PIN DAY';
    case 'switchyard': {
      const mask = Number(multi ? b.jackpots : b.network);
      const shots = [
        'Shoot the full orbit',
        'Hit Cargo',
        'Hit Signal',
        'Shoot the short loop',
      ];
      return (
        shots.find((_, i) => !(mask & (1 << i))) ??
        (multi
          ? 'Collect at Dispatch'
          : mask === 31
            ? 'Lock at Dispatch'
            : 'Shoot Dispatch')
      );
    }
    case 'double-crossed':
      if (multi)
        return b['cross-spinners'] === 3
          ? 'Collect the CROSS jackpot'
          : 'Spin both spinners for jackpot';
      return !b['cross-left']
        ? 'Finish left CROSS'
        : !b['cross-right']
          ? 'Finish right CROSS'
          : 'Shoot the lock';
    case 'andromeda':
      if (multi) return 'Shoot the spinner for double points';
      return state.lockedBalls.length
        ? 'Hit RELEASE for multiball'
        : state.dropTargets[6]?.isDown
          ? 'Shoot the exposed lock'
          : 'Drop the lock guard';
    case 'starlight':
      return !b['star-complete']
        ? 'Spell STAR'
        : !b['comet-lit']
          ? 'Light COMET'
          : !b['nova-lit']
            ? 'Light NOVA'
            : 'Collect at the observatory';
    case 'harlem':
      return state.ball.position.y < board.height / 2
        ? 'Aim for the upper saucers'
        : 'Feed the upper flipper';
    default: {
      if (board.name === 'Tactics Lab')
        return state.flippers.some((f) => f.engaged)
          ? 'Release and try a pass'
          : 'Practice a held catch';
      if (board.name !== 'Classic Table') return '';
      if (state.rules.bonusMultiplier > 1) return 'Shoot the saucer for bonus';
      const lane = ['left', 'center', 'right'].find(
        (l) => !m['top-' + l + '-lane'],
      );
      return 'Light the ' + (lane ?? 'left') + ' top lane';
    }
  }
}
