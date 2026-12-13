import type { PhysicsDebug } from '../game/physics-debug';
import { required } from './required-element';

// The overlay can stay active on the canvas while Settings is collapsed.
export function bindDebugPanel(
  settings: HTMLDetailsElement,
  toggle: HTMLInputElement,
  controls: HTMLElement,
  render: () => void,
): void {
  let timer: number | undefined;
  const sync = () => {
    controls.hidden = !toggle.checked;
    if (controls.hidden || !settings.open || document.hidden) {
      window.clearInterval(timer);
      timer = undefined;
    } else if (timer === undefined) {
      render();
      timer = window.setInterval(render, 100);
    }
  };
  settings.addEventListener('toggle', sync);
  toggle.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}

export function bindDebugControls(
  currentDebug: () => PhysicsDebug,
  renderDebug: () => void,
) {
  required<HTMLInputElement>('#debug-overlay').addEventListener(
    'change',
    (event) => {
      const enabled = (event.target as HTMLInputElement).checked;
      currentDebug().enabled = enabled;
      if (!enabled) {
        currentDebug().paused = false;
        currentDebug().speed = 1;
        required<HTMLSelectElement>('#debug-speed').value = '1';
      }
    },
  );
  required('#debug-pause').addEventListener('click', () => {
    currentDebug().paused = !currentDebug().paused;
  });
  required('#debug-step').addEventListener('click', () =>
    currentDebug().step(),
  );
  required<HTMLSelectElement>('#debug-speed').addEventListener(
    'change',
    (event) => {
      currentDebug().speed = Number((event.target as HTMLSelectElement).value);
    },
  );
  let lastDebugEvents = '';
  bindDebugPanel(
    required('.settings-panel'),
    required('#debug-overlay'),
    required('#debug-controls'),
    () => {
      renderDebug();
      const debug = currentDebug();
      required('#debug-pause').textContent = debug.paused ? 'Resume' : 'Pause';
      required('#debug-pause').setAttribute(
        'aria-pressed',
        String(debug.paused),
      );
      required('#debug-time').textContent =
        `${debug.paused ? 'Paused' : 'Running'} · ${debug.time.toFixed(2)} s · ${debug.speed}×`;
      const events = debug.events.join('\n');
      if (events !== lastDebugEvents) {
        lastDebugEvents = events;
        required('#debug-events').replaceChildren(
          ...debug.events.map((text) => {
            const li = document.createElement('li');
            li.textContent = text;
            return li;
          }),
        );
      }
    },
  );
}
