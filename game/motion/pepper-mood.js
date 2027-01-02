// How Pepper feels: where her eyes, ears, lids and tail are now, and where they want to go. No picture and no page in here: living-pepper.js draws her from it.
import { clamp } from '../lib/math.js';
import { randomBetween } from '../lib/random.js';

const STEP = 1000 / 60, // she moves in steps of a sixtieth of a second, so she is the same on every screen
  CIRCLE = 6.2832,
  BLINK = 190; // ms

/** Two numbers are left and right, or across and down. Times are those of performance.now(). */
export const mood = {
  eyes: [0, 0],
  eyesTo: [0, 0],
  tilt: 0, // of her head
  tiltTo: 0,
  ears: [0, 0],
  earSpeed: [0, 0],
  lid: 0, // 1 is shut
  breath: 0,
  tail: 0,
  /** how much of all this shows: from 0, the plain picture, to 1 */
  presence: 0,
  /** how much she stands in the light of outfit-world.js */
  lit: 0,
  isSleepy: false,
  isHappy: false,
  blinkAt: -1e4,
  shutUntil: 0,
  /** something has her attention until then */
  heldUntil: 0,
  nextBlink: 1500,
  nextFlick: 2600,
  nextGlance: 0,
};
const lidTo = now => {
  if (mood.isHappy || now < mood.shutUntil) return 1;
  return mood.isSleepy ? 0.52 : 0;
};

/** One sixtieth of a second passes. */
function step(now, isLit) {
  const eyeSpeed = now < mood.heldUntil ? 0.2 : 0.085;
  for (const i of [0, 1]) {
    mood.eyes[i] += (mood.eyesTo[i] - mood.eyes[i]) * eyeSpeed;
    mood.earSpeed[i] = (mood.earSpeed[i] - mood.ears[i] * 0.24) * 0.8;
    mood.ears[i] += mood.earSpeed[i];
  }
  mood.tilt += (mood.tiltTo - mood.tilt) * 0.07;
  mood.lid += (lidTo(now) - mood.lid) * 0.35;
  mood.breath = (mood.breath + (mood.isSleepy ? 1.5 : 2.3) / 60) % CIRCLE;
  mood.tail = (mood.tail + 1.25 / 60) % CIRCLE;
  mood.presence = Math.min(1, mood.presence + 1 / 36);
  mood.lit += ((isLit ? 1 : 0) - mood.lit) * 0.05;
}
/** Goes on from `last` up to now. Gives how far it came, for the next time. */
export function passTime(last, now, isLit) {
  let at = last;
  if (!at || now - at > 250) at = now - 16.7; // she was away: no catching up
  for (; now - at > 8.4; at += STEP) step(now, isLit);
  return at;
}

/** What she does of her own accord: blinks, flicks an ear, and looks around while nothing has her attention. */
export function decide(now) {
  if (now > mood.nextBlink) {
    mood.blinkAt = now;
    mood.nextBlink = now + (Math.random() < 0.22 ? 260 : randomBetween(1700, 4600));
  }
  if (now > mood.nextFlick) {
    if (!mood.isSleepy) {
      const ear = Math.random() < 0.5 ? 0 : 1;
      mood.earSpeed[ear] = (ear ? 1 : -1) * randomBetween(0.09, 0.13);
    }
    mood.nextFlick = now + randomBetween(1800, 5200);
  }
  if (now < mood.heldUntil || now <= mood.nextGlance) return;
  mood.eyesTo = glance();
  mood.tiltTo = mood.isSleepy ? 0.02 : randomBetween(-0.045, 0.045);
  mood.nextGlance = now + randomBetween(1100, 2600);
}
function glance() {
  if (mood.isSleepy) return [0, 0.4];
  return Math.random() < 0.35 ? [0, 0] : [randomBetween(-1, 1), randomBetween(-0.6, 0.7)];
}

/** She looks this far across and down, 1 being as far as she can without effort. */
export function lookTowards(across, down) {
  mood.eyesTo = [clamp(across, -1.15, 1.15), clamp(down, -0.9, 1.1)];
  mood.tiltTo = clamp(across, -1, 1) * 0.05;
}

/** A blink, a glance, an ear: that needs every frame. Only breathing looks the same with half of them. */
export const isLively = now =>
  mood.presence < 1 ||
  now - mood.blinkAt < BLINK + 20 ||
  Math.abs(lidTo(now) - mood.lid) > 0.01 ||
  Math.abs(mood.earSpeed[0]) + Math.abs(mood.earSpeed[1]) > 0.002 ||
  Math.abs(mood.eyesTo[0] - mood.eyes[0]) + Math.abs(mood.eyesTo[1] - mood.eyes[1]) > 0.12;

/** How far her lids are shut, a blink included. */
export function lidNow(now) {
  const part = (now - mood.blinkAt) / BLINK,
    blink = part > 0 && part < 1 ? Math.sin(part * Math.PI) * 1.25 : 0;
  return Math.min(1, Math.max(blink, mood.lid));
}

/** Her ears jump outwards, or inwards with a negative number. */
export const flickEars = (strength = 0.16) => {
  mood.earSpeed = [-strength, strength];
};
/** She presses her eyes shut for so many ms. */
export const squeezeEyes = duration => {
  mood.shutUntil = performance.now() + duration;
};
