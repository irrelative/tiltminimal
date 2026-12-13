import { BUILT_IN_TABLES } from '../boards/table-library';
import { TABLE_RULE_CARDS } from '../boards/table-rule-cards';
import { drawBoard } from '../render/canvas-renderer-board';
import { buildAppRoutePath, getAppRouteFromPathname } from './routes';

export const renderTableSelection = (
  host: HTMLElement,
  href: string,
  basePath: string,
): void => {
  const location = new URL(href);
  const route = getAppRouteFromPathname(location.pathname, basePath);
  const pending = new Map<Element, () => void>();
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? undefined
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              observer?.unobserve(entry.target);
              pending.get(entry.target)?.();
              pending.delete(entry.target);
            }
          },
          { rootMargin: '250px' },
        );
  host.replaceChildren(
    ...BUILT_IN_TABLES.filter((table) => !table.hiddenFromSelection).map(
      (table) => {
        const link = document.createElement('a');
        link.className = 'table-choice';
        const url = new URL(buildAppRoutePath(route, basePath), location);
        url.searchParams.set('table', table.id);
        link.href = url.href;
        link.setAttribute('aria-label', `Play ${table.board.name}`);
        const preview = document.createElement('canvas');
        preview.width = preview.height = 0;
        preview.className = 'table-preview';
        preview.setAttribute('aria-hidden', 'true');
        const draw = () => {
          const { board } = table;
          const scale = Math.min(
            1,
            (Math.max(320, preview.clientHeight) *
              Math.min(window.devicePixelRatio || 1, 2)) /
              board.height,
          );
          preview.width = Math.round(board.width * scale);
          preview.height = Math.round(board.height * scale);
          const context = preview.getContext('2d');
          if (!context) return;
          context.scale(scale, scale);
          drawBoard(context, board);
        };
        if (observer) {
          pending.set(preview, draw);
          observer.observe(preview);
        } else draw();
        const body = document.createElement('div');
        body.className = 'table-choice-copy';
        const meta = document.createElement('p');
        meta.className = 'eyebrow';
        meta.textContent = `${TABLE_RULE_CARDS[table.id].balls} balls`;
        const title = document.createElement('h2');
        title.textContent = table.board.name;
        const description = document.createElement('p');
        description.className = 'meta-text';
        description.textContent =
          table.description ?? TABLE_RULE_CARDS[table.id].objective;
        const action = document.createElement('span');
        action.className = 'table-choice-action';
        action.textContent = 'Play table →';
        body.append(meta, title, description, action);
        link.append(preview, body);
        return link;
      },
    ),
  );
};
