import { afterEach, expect, it, vi } from 'vitest';
import { bindDebugPanel } from '../src/app/debug-panel';
import { startStandalonePlaySession } from '../src/app/play-session';
import { startPhysicsSandboxSession } from '../src/app/physics-sandbox-session';
import { BUILT_IN_TABLES } from '../src/boards/table-library';
import type { CanvasRenderer } from '../src/render/canvas-renderer';
import type { GameAudio } from '../src/audio/game-audio';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('polls only while visible and refreshes immediately on every reopen', () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const settings = document.createElement('details');
  const toggle = document.createElement('input');
  const controls = document.createElement('div');
  const render = vi.fn();
  const change = () => toggle.dispatchEvent(new Event('change'));
  const expand = (open: boolean) => {
    settings.open = open;
    settings.dispatchEvent(new Event('toggle'));
  };
  bindDebugPanel(settings, toggle, controls, render);
  expect(controls.hidden).toBe(true);
  vi.advanceTimersByTime(500);
  expect(render).not.toHaveBeenCalled();
  expand(true);
  toggle.checked = true;
  change();
  change();
  expect(controls.hidden).toBe(false);
  expect(render).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(200);
  expect(render).toHaveBeenCalledTimes(3);
  expand(false);
  vi.advanceTimersByTime(500);
  expect(render).toHaveBeenCalledTimes(3);
  expand(true);
  expect(render).toHaveBeenCalledTimes(4);
  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(500);
  expect(render).toHaveBeenCalledTimes(4);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(render).toHaveBeenCalledTimes(5);
  toggle.checked = false;
  change();
  vi.advanceTimersByTime(500);
  expect(render).toHaveBeenCalledTimes(5);
  expect(vi.getTimerCount()).toBe(0);
});

const field = () => document.createElement('dd');
const sessionOptions = () => ({
  canvas: document.createElement('canvas'),
  modeTitle: field(),
  activeTable: BUILT_IN_TABLES[0],
  renderer: {
    renderGame: vi.fn(),
    renderPhysicsSandbox: vi.fn(),
  } as unknown as CanvasRenderer,
});

it('continues game notifications without writing hidden play diagnostics', () => {
  const fields = [field(), field(), field(), field()];
  const onStateChange = vi.fn();
  const session = startStandalonePlaySession({
    ...sessionOptions(),
    gameAudio: {
      connect: vi.fn(),
      disconnect: vi.fn(),
    } as unknown as GameAudio,
    onStateChange,
    playDebugStatus: fields[0],
    playDebugPosition: fields[1],
    playDebugVelocity: fields[2],
    playDebugSpin: fields[3],
  });
  try {
    session.loop.resetBall();
    expect(onStateChange).toHaveBeenCalledTimes(2);
    expect(fields.every((f) => !f.textContent)).toBe(true);
    session.renderDebug();
    expect(fields.every((f) => f.textContent)).toBe(true);
  } finally {
    session.loop.stop();
  }
});

it('updates sandbox controls independently of diagnostic readouts', () => {
  const fields = [field(), field(), field(), field()];
  const pauseButton = document.createElement('button');
  const session = startPhysicsSandboxSession({
    ...sessionOptions(),
    pauseButton,
    statusMessage: field(),
    debugStatus: fields[0],
    debugPosition: fields[1],
    debugVelocity: fields[2],
    debugSpin: fields[3],
  });
  try {
    session.loop.togglePaused();
    expect(pauseButton.textContent).toBeTruthy();
    expect(fields.every((f) => !f.textContent)).toBe(true);
    session.renderDebug();
    expect(fields.every((f) => f.textContent)).toBe(true);
  } finally {
    session.loop.stop();
  }
});
