// How a card moves in the hand: it leans after the finger on a spring, turns over, breathes a little when nobody holds it, and the finger is a lamp.
import { clamp, mix } from '../lib/math.js';

const STEP = 0.008, // seconds. The spring runs at a fixed pace, so that it feels the same on every phone
  LAMP_FAR = { x: -0.24, y: 0.42, z: 0.95 }, // where the light is when no finger is there, in card widths from the middle
  LAMP_NEAR = 0.42; // how near the light of the finger is

/** isCalm: () => true when nothing should sway or swing. */
export function createCardMovement(isCalm) {
  const lean = { x: 0, y: 0, speedX: 0, speedY: 0, toX: 0, toY: 0 },
    turned = { angle: 0, speed: 0, to: 0 },
    lamp = { on: 0, to: 0, ...LAMP_FAR, toX: LAMP_FAR.x, toY: LAMP_FAR.y };
  let held = false,
    idle = 1; // 0: in the hand, 1: left alone, and it sways

  function jumpTo(angle) {
    turned.to = angle;
    if (!isCalm()) return;
    turned.angle = angle;
    turned.speed = 0;
  }
  return {
    lean,
    turned,
    lamp,
    /** One frame. seconds: since the last one; now: the clock in seconds */
    move(seconds, now) {
      const calm = isCalm(),
        free = !held && !calm;
      idle = mix(idle, free ? 1 : 0, 1 - Math.exp(-seconds * (free ? 1.2 : 9)));
      const swayX = Math.sin(now * 0.62) * 0.26 + Math.sin(now * 0.37 + 1) * 0.12,
        swayY = Math.sin(now * 0.49 + 0.6) * 0.2,
        x = lean.toX + swayX * idle,
        y = lean.toY + swayY * idle,
        pull = calm ? 60 : 150,
        brake = calm ? 16 : held ? 19 : 13,
        turnBrake = calm ? 18 : 13.5,
        steps = Math.ceil(seconds / STEP),
        step = seconds / steps;
      for (let i = 0; i < steps; i++) {
        lean.speedX += ((x - lean.x) * pull - lean.speedX * brake) * step;
        lean.x += lean.speedX * step;
        lean.speedY += ((y - lean.y) * pull - lean.speedY * brake) * step;
        lean.y += lean.speedY * step;
        turned.speed += ((turned.to - turned.angle) * 78 - turned.speed * turnBrake) * step;
        turned.angle += turned.speed * step;
      }
      const part = 1 - Math.exp(-seconds * 12);
      lamp.on = mix(lamp.on, lamp.to, part);
      lamp.x = mix(lamp.x, lamp.toX, part);
      lamp.y = mix(lamp.y, lamp.toY, part);
      lamp.z = mix(lamp.z, lamp.to ? LAMP_NEAR : LAMP_FAR.z, part);
    },
    /** Leans that way, -1 to 1. Null lets go. */
    tilt(x, y) {
      held = x != null;
      const most = isCalm() ? 0.35 : 1;
      lean.toX = held ? clamp(x, -1, 1) * most : 0;
      lean.toY = held ? clamp(-y, -1, 1) * most : 0;
    },
    /** The lamp follows the finger to this place, in card widths from the middle. */
    lightFinger(x, y) {
      lamp.to = 1;
      lamp.toX = clamp(x, -0.6, 0.6);
      lamp.toY = clamp(y, -0.8, 0.8);
    },
    lightOff() {
      lamp.to = 0;
      lamp.toX = LAMP_FAR.x;
      lamp.toY = LAMP_FAR.y;
    },
    /** The light that is always on goes there at once. */
    moveLight(x, y) {
      lamp.x = lamp.toX = x;
      lamp.y = lamp.toY = y;
    },
    /** Turns it over, or to the side asked for: true is the back. */
    flip(toBack) {
      const showsBack = !!(Math.round(turned.to / Math.PI) & 1);
      jumpTo(toBack === undefined || !!toBack !== showsBack ? turned.to + Math.PI : turned.to);
    },
    /** By hand: it turns after the finger, to this many radians. */
    turn: jumpTo,
    /** Straight there, without the spring. */
    set(x, y, back) {
      Object.assign(lean, { x, y: -y, toX: x, toY: -y, speedX: 0, speedY: 0 });
      turned.angle = turned.to = back ? Math.PI : 0;
      held = true;
      idle = 0;
    },
  };
}
