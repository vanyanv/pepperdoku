// How Pepper behaves on her stage: she leans with the phone, looks at the finger or around, and blinks.
import { clamp } from '../lib/math.js';

const BLINK = 210, // milliseconds
  TWICE = 0.2; // how often a second blink comes right after the first

export function createStageMovement() {
  const tilt = [0, 0],
    look = [0, 0], // where she looks
    finger = { x: 0.5, y: 0.4, light: 0 };
  let held = null, // how the phone is held, or null when nobody tells
    isDown = false,
    last = 0,
    blinkAt = -1e4,
    nextBlink = 2600;

  const movement = {
    tilt,
    look,
    finger,
    eyelids: 0, // 1 is closed
    /** One frame. */
    move(now) {
      const seconds = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      lean(now, seconds);
      blink(now);
      lookAround(now, seconds);
      finger.light += (+isDown - finger.light) * (1 - Math.exp(-seconds * (isDown ? 14 : 3.5)));
    },
    /** For a still picture. */
    rest() {
      tilt[0] = tilt[1] = 0;
      finger.light = movement.eyelids = 0;
    },
    tiltTo(x, y) {
      held = x == null ? null : [clamp(x, -1, 1), clamp(y, -1, 1)];
    },
    press(x, y, down) {
      finger.x = x;
      finger.y = y;
      isDown = !!down;
    },
  };
  function lean(now, seconds) {
    const to = held || [Math.sin((now / 1000) * 0.7) * 0.5, Math.sin((now / 1000) * 0.47 + 1) * 0.4],
      part = 1 - Math.exp(-seconds * (held ? 9 : 2.5));
    for (const i of [0, 1]) tilt[i] += (to[i] - tilt[i]) * part;
  }
  function blink(now) {
    if (now > nextBlink) {
      blinkAt = now;
      nextBlink = now + (Math.random() < TWICE ? 260 : 2200 + Math.random() * 3600);
    }
    const part = (now - blinkAt) / BLINK;
    movement.eyelids = part < 1 ? Math.sin(Math.PI * part) ** 0.6 : 0;
    if (nextBlink - now > 9000) nextBlink = now + 2000; // the clock was set back
  }
  function lookAround(now, seconds) {
    const to =
        isDown || finger.light > 0.3
          ? [clamp((finger.x - 0.5) * 2.4, -1, 1), clamp((finger.y - 0.4) * 2.4, -1, 1)]
          : [Math.sin(now / 2300) * 0.6, Math.sin(now / 3100 + 1) * 0.4],
      part = 1 - Math.exp(-seconds * 6);
    for (const i of [0, 1]) look[i] += (to[i] - look[i]) * part;
  }
  return movement;
}
