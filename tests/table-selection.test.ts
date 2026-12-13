// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { renderTableSelection } from '../src/app/table-selection';
import { BUILT_IN_TABLES } from '../src/boards/table-library';

afterEach(() => vi.restoreAllMocks());
it.each([
  ['/arcade/', '/arcade/'],
  ['/arcade/physics?table=missing', '/arcade/physics'],
])(
  'builds table choices at %s with native shareable links',
  (path, expectedPath) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const host = document.createElement('div');
    renderTableSelection(host, `https://example.com${path}`, '/arcade/');
    const links = [...host.querySelectorAll('a')];
    const visibleIds = [
      'alien-star',
      'just-one-more',
      'classic-table',
      'double-crossed',
      'starlight-em',
      'switchyard',
      'tactics-lab',
    ];
    expect(links).toHaveLength(visibleIds.length);
    expect(BUILT_IN_TABLES.some((table) => table.id === 'andromeda')).toBe(
      true,
    );
    expect(
      BUILT_IN_TABLES.some((table) => table.id === 'harlem-globetrotters'),
    ).toBe(true);
    for (const [i, link] of links.entries()) {
      const url = new URL(link.href);
      expect(url.pathname).toBe(expectedPath);
      expect(url.searchParams.get('table')).toBe(visibleIds[i]);
      expect(link.textContent).toContain(
        BUILT_IN_TABLES.find((table) => table.id === visibleIds[i])!.board.name,
      );
      expect(link.querySelector('canvas')?.getAttribute('aria-hidden')).toBe(
        'true',
      );
    }
    expect(host.querySelector('select')).toBeNull();
  },
);

it('allocates a bounded preview only as each card approaches the viewport', () => {
  let show: (target: Element) => void = () => {};
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: unknown[]) => void) {
        show = (target) => cb([{ target, isIntersecting: true }]);
      }
      observe() {}
      unobserve() {}
    },
  );
  try {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const host = document.createElement('div');
    renderTableSelection(host, 'https://example.com/', '/');
    const [first, second] = host.querySelectorAll('canvas');
    expect(first.width).toBe(0);
    show(first);
    expect(first.width).toBeGreaterThan(0);
    expect(first.height).toBeLessThanOrEqual(640);
    expect(second.width).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
