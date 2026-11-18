import { createAnalyticsSender } from './app/analytics';
import { BUILT_IN_TABLES } from './boards/table-library';
import { renderTableSelection } from './app/table-selection';
import { buildReplayPath, getReplayId } from './app/routes';
import './styles.css';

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
    document.querySelector('#table-grid')!.before(demo);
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
