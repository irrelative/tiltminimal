import { practiceShot } from './shot-practice';
import { shotGoals } from '../replay/goals';
import { CanvasRenderer } from '../render/canvas-renderer';
import type { PlaytestArtifact } from '../playtest/artifact';

import {
  MAX_CLIP_SECONDS,
  parseReplay,
  replayTable,
  timelineForRecording,
  verifiedTimeline,
} from '../replay/clip';
import { buildReplayPath, normalizeBasePath } from './routes';

const button = (text: string, action: () => void) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.addEventListener('click', action);
  return element;
};

const canvasFor = (name: string) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'replay-canvas';
  canvas.setAttribute('aria-label', name);
  return canvas;
};

const slider = (label: string, max: number, value = 0) => {
  const wrap = document.createElement('label');
  wrap.textContent = label;
  const input = document.createElement('input');
  input.type = 'range';
  input.min = '0';
  input.max = String(max);
  input.value = String(value);
  wrap.append(input);
  return { wrap, input };
};

const countRetry = () => {
  void fetch('/api/replays/retry', { method: 'POST', keepalive: true }).catch(
    () => {},
  );
};

export function openReplayEditor(recording: PlaytestArtifact): Promise<void> {
  const timeline = timelineForRecording(recording);
  const last = timeline.times.length - 1;
  const duration = timeline.times[last];
  const dialog = document.createElement('dialog');
  dialog.className = 'replay-dialog';
  const heading = document.createElement('h2');
  heading.textContent = 'Practice or share a shot';
  dialog.setAttribute('aria-label', heading.textContent);
  const close = button('Close', () => dialog.close());
  const canvas = canvasFor(recording.board.name);
  canvas.style.aspectRatio = `${recording.board.width} / ${recording.board.height}`;
  const renderer = new CanvasRenderer(canvas);
  const start = slider(
    'Clip start',
    last,
    timeline.frameAt(Math.max(0, duration - 8)),
  );
  const end = slider('Clip end', last, last);
  const cursor = slider('Preview', last, start.input.valueAsNumber);
  const mark = button('Set retry start to preview', () => {
    marker = cursor.input.valueAsNumber;
    update();
  });
  const status = document.createElement('p');
  const result = document.createElement('p');
  result.setAttribute('role', 'status');
  const link = document.createElement('input');
  link.readOnly = true;
  link.setAttribute('aria-label', 'Replay link');
  const copy = button('Copy link', () => {
    link.focus();
    link.select();
    result.textContent = 'Copy the selected link. It expires in seven days.';
    void navigator.clipboard
      ?.writeText(link.value)
      .then(() => {
        result.textContent = 'Link copied. It expires in seven days.';
      })
      .catch(() => {
        result.textContent =
          'Copy the selected link. It expires in seven days.';
      });
  });
  const published = document.createElement('div');
  published.hidden = true;
  published.append(link, copy);
  let marker = -1;
  let busy = false;
  const goal = document.createElement('select');
  goal.setAttribute('aria-label', 'Shot goal');
  goal.add(new Option('Free practice', ''));
  for (const [value, label] of shotGoals(recording.board))
    goal.add(new Option(label, value));
  let stopAttempt: (() => void) | undefined;
  const practice = button('Practice shot', () => {
    stopAttempt?.();
    stopAttempt = practiceShot(
      canvas,
      renderer,
      recording.board,
      timeline.stateAt(marker),
      status,
      goal.value,
    );
    practice.textContent = 'Restart shot';
  });
  const cancel = () => {
    stopAttempt?.();
    stopAttempt = undefined;
    practice.textContent = 'Practice shot';
  };
  dialog.addEventListener('close', cancel);
  const interrupt = () => {
    if (document.hidden) {
      cancel();
      update();
    }
  };
  document.addEventListener('visibilitychange', interrupt);
  dialog.addEventListener('close', () =>
    document.removeEventListener('visibilitychange', interrupt),
  );
  goal.addEventListener('change', () => {
    published.hidden = true;
    update();
  });
  const publish = button('Create link', () => {
    if (publish.disabled) return;
    const clip = timeline.clip(
      recording.tableId,
      start.input.valueAsNumber,
      end.input.valueAsNumber,
      marker,
    );
    if (goal.value) clip.goal = goal.value;
    busy = true;
    published.hidden = true;
    update();
    result.textContent = 'Creating link…';
    void (async () => {
      try {
        const response = await fetch('/api/replays', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(clip),
        });
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.error ?? 'Could not create a replay link.');
        }
        const data = (await response.json()) as {
          id: string;
          expiresAt: number;
        };
        link.value = new URL(
          buildReplayPath(data.id, import.meta.env.BASE_URL),
          location.origin,
        ).href;
        published.hidden = false;
        result.textContent = `Link expires ${new Date(data.expiresAt).toLocaleString()}.`;
        copy.focus();
      } catch (error) {
        result.textContent =
          error instanceof Error
            ? error.message
            : 'Could not create a replay link.';
      } finally {
        busy = false;
        update();
      }
    })();
  });

  function update() {
    cancel();
    goal.disabled = busy;
    const first = start.input.valueAsNumber;
    const stop = end.input.valueAsNumber;
    const frame = cursor.input.valueAsNumber;
    const state = timeline.stateAt(frame);
    if (marker < first || marker >= stop || !timeline.liveFrames[marker]) {
      marker = -1;
      for (let candidate = first; candidate < stop; candidate++) {
        if (timeline.liveFrames[candidate]) {
          marker = candidate;
          break;
        }
      }
    }
    const seconds = timeline.times[stop] - timeline.times[first];
    mark.disabled =
      busy || frame < first || frame >= stop || state.status !== 'playing';
    practice.disabled = busy || marker < 0;
    publish.disabled =
      busy ||
      marker < 0 ||
      seconds < 1 - 1e-8 ||
      seconds > MAX_CLIP_SECONDS + 1e-8;
    const preview = timeline.times[frame].toFixed(2);
    cursor.input.setAttribute('aria-valuetext', `${preview} seconds`);
    status.textContent =
      seconds < 1 - 1e-8 || seconds > MAX_CLIP_SECONDS + 1e-8
        ? 'Choose a clip between 1 and 12 seconds.'
        : marker < 0
          ? 'Include a moment with a ball in play.'
          : `${seconds.toFixed(2)} s clip · Preview at ${preview} s · Retry starts ${(timeline.times[marker] - timeline.times[first]).toFixed(2)} s into the clip.`;
    renderer.renderGame(recording.board, state, timeline.inputAt(frame));
  }
  for (const control of [start, end, cursor]) {
    control.input.addEventListener('input', () => {
      if (control !== cursor) cursor.input.value = control.input.value;
      update();
    });
  }
  dialog.append(
    heading,
    canvas,
    start.wrap,
    end.wrap,
    cursor.wrap,
    mark,
    goal,
    practice,
    status,
    publish,
    close,
    result,
    published,
  );
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  update();
  return new Promise((resolve) =>
    dialog.addEventListener('close', () => resolve(), { once: true }),
  );
}

export async function showReplay(id: string): Promise<void> {
  const view = document.createElement('main');
  view.className = 'replay-page';
  const title = document.createElement('h1');
  title.textContent = 'Pinball replay';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = 'Loading replay…';
  const back = document.createElement('a');
  back.textContent = 'Tables';
  back.href = normalizeBasePath(import.meta.env.BASE_URL);
  view.append(back, title, status);
  document.querySelector('.app-shell')!.replaceWith(view);
  let tableId: string | undefined;
  try {
    const data: unknown = await (async () => {
      if (id === 'switchyard-demo') {
        const { switchyardDemo } = await import('../replay/switchyard-demo');
        return switchyardDemo();
      }
      if (!/^[\da-f-]{36}$/i.test(id))
        throw new Error('Replay link not found.');
      const response = await fetch(`/api/replays/${id}`);
      if (response.status === 404)
        throw new Error('This replay link expired or could not be found.');
      if (!response.ok) throw new Error('Could not load this replay.');
      return response.json();
    })();
    if (
      data &&
      typeof data === 'object' &&
      'tableId' in data &&
      typeof data.tableId === 'string'
    )
      tableId = replayTable(data.tableId)?.id;
    const clip = parseReplay(data);
    const table = replayTable(clip.tableId)!;
    const timeline = verifiedTimeline(clip);
    const board = table.board;
    const canvas = canvasFor(board.name);
    const renderer = new CanvasRenderer(canvas);
    let stopAttempt: (() => void) | undefined;
    const last = timeline.times.length - 1;
    const scrubber = slider('Replay position', last);
    const retryState = timeline.stateAt(clip.retryFrame);
    let frame = 0;
    let raf = 0;
    let active = false;
    let playing = false;
    const stop = () => {
      cancelAnimationFrame(raf);
      stopAttempt?.();
      stopAttempt = undefined;
      active = false;
      playing = false;
      canvas.classList.remove('replay-live');
      play.textContent = 'Play replay';
    };
    const draw = () => {
      scrubber.input.value = String(frame);
      scrubber.input.setAttribute(
        'aria-valuetext',
        `${timeline.times[frame].toFixed(2)} seconds`,
      );
      renderer.renderGame(
        board,
        timeline.stateAt(frame),
        timeline.inputAt(frame),
      );
    };
    const play = button('Play replay', () => {
      if (playing) {
        stop();
        return;
      }
      if (frame === last) frame = 0;
      const start = performance.now() - timeline.times[frame] * 1000;
      playing = true;
      play.textContent = 'Pause replay';
      const tick = (now: number) => {
        frame = timeline.frameAt((now - start) / 1000);
        draw();
        if (frame < last) raf = requestAnimationFrame(tick);
        else stop();
      };
      raf = requestAnimationFrame(tick);
    });
    const retry = button('Try this shot', () => {
      stop();
      active = true;
      play.hidden = scrubber.wrap.hidden = true;
      watch.hidden = false;
      retry.textContent = 'Retry again';
      countRetry();
      stopAttempt = practiceShot(
        canvas,
        renderer,
        board,
        retryState,
        status,
        clip.goal,
      );
    });
    const watch = button('Watch replay', () => {
      stop();
      watch.hidden = true;
      play.hidden = scrubber.wrap.hidden = false;
      retry.textContent = 'Try this shot';
      status.textContent = '';
      frame = 0;
      draw();
      play.focus();
    });
    watch.hidden = true;
    scrubber.input.addEventListener('input', () => {
      stop();
      frame = scrubber.input.valueAsNumber;
      draw();
    });
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', (event) => {
      if (active && event.key === 'Escape') watch.click();
    });
    window.addEventListener('pagehide', () => {
      if (active) watch.click();
      else stop();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && active) watch.click();
      else if (document.hidden) stop();
    });
    canvas.style.aspectRatio = `${board.width} / ${board.height}`;
    title.textContent =
      id === 'switchyard-demo'
        ? 'Switchyard shot challenge'
        : `${board.name} replay`;
    status.textContent = '';
    const actions = document.createElement('div');
    actions.className = 'replay-actions';
    actions.append(play, retry, watch);
    if (clip.goal) {
      const goal = document.createElement('p');
      goal.textContent = 'Goal — ' + shotGoals(board).get(clip.goal);
      view.append(goal);
    }
    view.append(canvas, scrubber.wrap, actions);
    draw();
    if (id === 'switchyard-demo')
      void fetch('/api/replays/demo-open', {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
  } catch (error) {
    status.textContent =
      error instanceof Error ? error.message : 'Could not open this replay.';
    if (tableId) {
      back.textContent = 'Play this table';
      back.href += `?table=${encodeURIComponent(tableId)}`;
    }
  }
}
