// A finger on a large, living card: it tilts the card and is a lamp on its foil. A tap turns it over, a flick brings the next one.
import { clamp } from '../../lib/math.js';
import { feel } from '../../ui/touch-feel.js';

const TAP = 7, // a finger that moved less, in px, has tapped
  FLICK_WAY = 50, // px to the side, and 1.4 times as much as up or down
  FLICK_SLANT = 1.4,
  FLICK_SPEED = 0.5, // px for each ms at the end, or 0.4 the whole way
  SWEEP_SPEED = 0.4,
  LAST_BIT = 150, // ms over which the speed at the end is measured
  KEPT_STEPS = 6,
  ONE_FRAME = 16; // ms, so that two events at the same moment don't make an endless speed

/** From 0 and 1 at the edges of the card to -1 and 1. */
const tiltOf = part => clamp(part * 2 - 1, -1, 1);

/** Was that a flick? way: { x, y } from where it began. steps: [time, x] of the last moves */
function isFlick(event, began, way, steps) {
  const [time, x] = steps.find(step => event.timeStamp - step[0] < LAST_BIT) || [0, event.clientX],
    speed = (event.clientX - x) / Math.max(ONE_FRAME, event.timeStamp - time),
    average = way.x / Math.max(ONE_FRAME, event.timeStamp - began),
    isSideways = Math.abs(way.x) > FLICK_WAY && Math.abs(way.x) > Math.abs(way.y) * FLICK_SLANT;
  return isSideways && ((Math.abs(speed) > FLICK_SPEED && speed * way.x > 0) || Math.abs(average) > SWEEP_SPEED);
}

/**
 * element: the card on the page. card: from mountOwned (graphics/owned-card.js). room: how much of its canvas the card takes.
 * onMove(): something moves. onFlick(1 or -1): the next one, or the one before; without it a flick only tilts
 */
export function tiltByFinger(element, card, { room, onMove, onFlick }) {
  const margin = (1 - room) / 2;
  let start = null,
    furthest = 0,
    steps = [];
  /** The card leans to where the finger is, from the first touch, and its light is there. */
  function follow(event, isDown) {
    const box = element.getBoundingClientRect(),
      x = (event.clientX - box.left) / box.width,
      y = (event.clientY - box.top) / box.height;
    if (isDown) card.tilt(tiltOf(x), tiltOf(y));
    card.press(margin + x * room, margin + y * room, isDown);
  }
  element.onpointerdown = event => {
    start = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    furthest = 0;
    steps = [];
    try {
      element.setPointerCapture(event.pointerId);
    } catch {}
    element.classList.add('held', 'came');
    follow(event, true);
    onMove();
  };
  element.onpointermove = event => {
    if (!start) return;
    furthest = Math.max(furthest, Math.hypot(event.clientX - start.x, event.clientY - start.y));
    follow(event, true);
    onMove();
    steps.push([event.timeStamp, event.clientX]);
    if (steps.length > KEPT_STEPS) steps.shift();
  };
  element.onpointerup = element.onpointercancel = event => {
    if (!start) return;
    const way = { x: event.clientX - start.x, y: event.clientY - start.y },
      began = start.time,
      isLifted = event.type === 'pointerup';
    start = null;
    element.classList.remove('held');
    if (isLifted && onFlick && isFlick(event, began, way, steps)) {
      onFlick(way.x < 0 ? 1 : -1);
      return;
    }
    follow(event, false);
    card.tilt(null);
    if (isLifted && furthest < TAP) {
      card.flip();
      feel('light');
    }
    onMove();
  };
}

const SWING = 450; // ms
/** A card that has just come swings in, with a flash over its foil. hasFlash: not for a card that would take it for a finger */
export function swingIn(element, card, hasFlash = true) {
  card.tilt(-0.9, 0.3);
  if (hasFlash) card.press(0.35, 0.3, true);
  setTimeout(() => {
    if (element.classList.contains('held')) return;
    if (hasFlash) card.press(0.5, 0.5, false);
    card.tilt(null);
  }, SWING);
}
