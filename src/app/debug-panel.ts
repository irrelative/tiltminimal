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
