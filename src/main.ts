import { dailyChallenge } from './app/daily';
import { createAnalyticsSender } from './app/analytics';
import { BUILT_IN_TABLES } from './boards/table-library';
import { renderTableSelection } from './app/table-selection';
import { buildReplayPath, getReplayId } from './app/routes';
import './styles.css';

const daily = dailyChallenge();
const url = new URL(location.href);
if (
  url.searchParams.get('daily') === '1' &&
  !/\/physics\/?$/.test(url.pathname) &&
  !getReplayId(url.pathname, import.meta.env.BASE_URL)
) {
  url.searchParams.set('table', daily.table.id);
  history.replaceState(history.state, '', url);
}
const selected = new URLSearchParams(window.location.search).get('table');
const replay = getReplayId(location.pathname, import.meta.env.BASE_URL);
if (replay) {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex';
  document.head.append(robots);
  void import('./app/replay-ui').then(({ showReplay }) => showReplay(replay));
} else if (BUILT_IN_TABLES.some((table) => table.id === selected)) {
  document.querySelector<HTMLElement>('.workspace')!.hidden = false;
  void import('./app/game-app');
} else {
  document.querySelector<HTMLElement>('#table-selection')!.hidden = false;
  if (!/\/physics\/?$/.test(location.pathname)) {
    const demo = document.createElement('a');
    demo.className = 'replay-demo-link';
    demo.href = buildReplayPath('switchyard-demo', import.meta.env.BASE_URL);
    demo.textContent = 'Watch and retry a Switchyard shot →';
    const challenge = document.createElement('a');
    challenge.href = '?daily=1';
    challenge.className = 'daily-link';
    challenge.textContent =
      'Daily challenge · ' + daily.table.board.name + ' →';
    document.querySelector('#table-grid')!.before(challenge, demo);
  }
  renderTableSelection(
    document.querySelector<HTMLElement>('#table-grid')!,
    window.location.href,
    import.meta.env.BASE_URL,
  );
}

if (!replay && !/\/physics\/?$/.test(window.location.pathname)) {
  createAnalyticsSender()({
    type: 'view',
    tableId: BUILT_IN_TABLES.some((t) => t.id === selected)
      ? selected!
      : 'gallery',
  });
}
