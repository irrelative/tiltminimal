// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { KeyboardInput, PlayInput } from '../src/input/keyboard-input';

describe('KeyboardInput', () => {
  let input: KeyboardInput;

  beforeEach(() => {
    input = new KeyboardInput();
    input.connect();
  });

  afterEach(() => {
    input.disconnect();
  });

  it('maps left and right shift to the flippers', () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Shift', code: 'ShiftLeft' }),
    );
    expect(input.getState().leftPressed).toBe(true);
    expect(input.getState().rightPressed).toBe(false);

    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Shift', code: 'ShiftRight' }),
    );
    expect(input.getState().leftPressed).toBe(true);
    expect(input.getState().rightPressed).toBe(true);

    window.dispatchEvent(
      new KeyboardEvent('keyup', { key: 'Shift', code: 'ShiftLeft' }),
    );
    expect(input.getState().leftPressed).toBe(false);
    expect(input.getState().rightPressed).toBe(true);

    window.dispatchEvent(
      new KeyboardEvent('keyup', { key: 'Shift', code: 'ShiftRight' }),
    );
    expect(input.getState().rightPressed).toBe(false);
  });

  it('keeps arrow keys mapped to the same flippers', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));

    expect(input.getState()).toMatchObject({
      leftPressed: true,
      rightPressed: true,
      launchPressed: true,
    });
  });

  it('maps Q and E to short strokes and clears them on reset', () => {
    for (const key of ['q', 'e'])
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    expect(input.getState()).toMatchObject({
      leftShortPressed: true,
      rightShortPressed: true,
      leftPressed: false,
      rightPressed: false,
    });
    input.reset();
    expect(input.getState().leftShortPressed).toBeUndefined();
    expect(input.getState().rightShortPressed).toBeUndefined();
  });

  it('requires a fresh press after clearing held controls, ignoring held key repeats', () => {
    const key = { key: 'ArrowUp', code: 'ArrowUp' };
    window.dispatchEvent(new KeyboardEvent('keydown', key));
    input.reset();
    window.dispatchEvent(
      new KeyboardEvent('keydown', { ...key, repeat: true }),
    );
    expect(input.getState().launchPressed).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keyup', key));
    window.dispatchEvent(new KeyboardEvent('keydown', key));
    expect(input.getState().launchPressed).toBe(true);
  });

  it('maps z, slash, and space to left, right, and up nudges', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));

    expect(input.getState()).toMatchObject({
      nudgeLeftPressed: true,
      nudgeRightPressed: true,
      nudgeUpPressed: true,
      launchPressed: false,
    });

    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'z' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: '/' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }));

    expect(input.getState()).toMatchObject({
      nudgeLeftPressed: false,
      nudgeRightPressed: false,
      nudgeUpPressed: false,
    });
  });
});

describe('PlayInput', () => {
  let canvas: HTMLCanvasElement;
  let input: PlayInput;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    Object.defineProperty(canvas, 'getBoundingClientRect', {
      value: () => ({
        left: 0,
        top: 0,
        width: 900,
        height: 1400,
        right: 900,
        bottom: 1400,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    });
    input = new PlayInput(canvas);
    input.connect();
  });

  afterEach(() => {
    input.disconnect();
  });

  it('maps lower-left and lower-right touches to the flippers', () => {
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 140,
      clientY: 1200,
    });
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 760,
      clientY: 1220,
    });

    expect(input.getState()).toMatchObject({
      leftPressed: true,
      rightPressed: true,
      launchPressed: false,
    });

    dispatchPointer(canvas, 'pointerup', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 140,
      clientY: 1200,
    });
    dispatchPointer(canvas, 'pointerup', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 760,
      clientY: 1220,
    });

    expect(input.getState()).toMatchObject({
      leftPressed: false,
      rightPressed: false,
    });
  });

  it('holds a short stroke from the separate touch control and clears it on cancel', () => {
    input.disconnect();
    const left = document.createElement('button');
    const right = document.createElement('button');
    input = new PlayInput(canvas, { left, right });
    input.connect();
    const pointer = {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 20,
      clientY: 20,
    };
    dispatchPointer(left, 'pointerdown', pointer);
    expect(input.getState()).toMatchObject({
      leftShortPressed: true,
      leftPressed: false,
    });
    dispatchPointer(left, 'pointercancel', pointer);
    expect(input.getState().leftShortPressed).toBeUndefined();
  });

  it('clears held touches when the window loses focus', () => {
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 140,
      clientY: 1200,
    });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    expect(input.getState().leftPressed).toBe(true);
    expect(input.getState().launchPressed).toBe(true);
    window.dispatchEvent(new Event('blur'));
    expect(input.getState().leftPressed).toBe(false);
    expect(input.getState().launchPressed).toBe(false);
  });

  it.each(['pointercancel', 'lostpointercapture'])(
    'releases only the interrupted finger on %s',
    (type) => {
      const left = {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 140,
        clientY: 1200,
      };
      const right = { ...left, pointerId: 2, clientX: 760 };
      dispatchPointer(canvas, 'pointerdown', left);
      dispatchPointer(canvas, 'pointerdown', right);
      dispatchPointer(canvas, type, left);
      expect(input.getState()).toMatchObject({
        leftPressed: false,
        rightPressed: true,
      });
      dispatchPointer(canvas, 'pointerup', right);
      expect(input.getState().rightPressed).toBe(false);
    },
  );

  it('clears touches and queued nudges on rotation', () => {
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 140,
      clientY: 1200,
    });
    window.dispatchEvent(new Event('orientationchange'));
    expect(input.getState()).toMatchObject({
      leftPressed: false,
      launchPressed: false,
    });
  });

  it('does not turn a swipe starting in the center into a right-side plunge', () => {
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 540,
      clientY: 700,
    });
    dispatchPointer(canvas, 'pointermove', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 570,
      clientY: 800,
    });
    expect(input.getState().launchPressed).toBe(false);
  });

  it('maps touch swipes to nudge pulses', () => {
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 420,
      clientY: 700,
    });
    dispatchPointer(canvas, 'pointermove', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 350,
      clientY: 698,
    });

    expect(input.getState()).toMatchObject({
      nudgeLeftPressed: true,
      nudgeRightPressed: false,
      nudgeUpPressed: false,
    });
    expect(input.getState().nudgeLeftPressed).toBe(false);

    dispatchPointer(canvas, 'pointerup', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 350,
      clientY: 698,
    });

    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 470,
      clientY: 760,
    });
    dispatchPointer(canvas, 'pointermove', {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 472,
      clientY: 700,
    });

    expect(input.getState()).toMatchObject({
      nudgeUpPressed: true,
    });
  });

  it('uses a downward swipe on the right side to hold the plunger', () => {
    dispatchPointer(canvas, 'pointerdown', {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 760,
      clientY: 720,
    });
    dispatchPointer(canvas, 'pointermove', {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 768,
      clientY: 790,
    });

    expect(input.getState()).toMatchObject({
      launchPressed: true,
      rightPressed: false,
    });

    dispatchPointer(canvas, 'pointerup', {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 768,
      clientY: 790,
    });

    expect(input.getState().launchPressed).toBe(false);
  });
});

it('suppresses playfield long-press defaults only while input is connected', () => {
  const canvas = document.createElement('canvas');
  const sidebar = document.createElement('div');
  const input = new PlayInput(canvas);
  input.connect();
  for (const type of ['contextmenu', 'selectstart']) {
    const event = new Event(type, { cancelable: true });
    canvas.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    const outside = new Event(type, { cancelable: true });
    sidebar.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
  }
  input.disconnect();
  for (const type of ['contextmenu', 'selectstart']) {
    const event = new Event(type, { cancelable: true });
    canvas.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  }
});

const dispatchPointer = (
  target: EventTarget,
  type: string,
  init: {
    pointerId: number;
    pointerType: string;
    clientX: number;
    clientY: number;
  },
): void => {
  const event = new Event(type, {
    bubbles: true,
    cancelable: true,
  }) as Event & {
    pointerId: number;
    pointerType: string;
    clientX: number;
    clientY: number;
  };

  for (const [key, value] of Object.entries(init)) {
    Object.defineProperty(event, key, {
      configurable: true,
      value,
    });
  }
  target.dispatchEvent(event);
};
