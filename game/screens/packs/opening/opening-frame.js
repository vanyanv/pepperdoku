// One clock for all of it: what happens in every frame, whatever the opening is doing.
import { clamp, mix } from '../../../lib/math.js';
import { moveCards } from './card-places.js';
import { deckFrame, shownFrame } from './deck-steps.js';
import { darkFrame } from './great-card.js';
import { random } from './opening-movement.js';
import { elements, page } from './opening-page.js';
import { opening, pace, view } from './opening-state.js';
import { riseFrame } from './pack-steps.js';
import { wakeFrame } from './behind-pack.js';

const PHASES = {
  pack: seconds => opening.way.frame(seconds),
  out: riseFrame,
  burst: seconds => opening.way.burst?.(seconds),
  wake: wakeFrame,
  deck: deckFrame,
  dark: darkFrame,
  shown: shownFrame,
};
const WHITE = [1, 1, 1],
  SHADOW = [0.05, 0.04, 0.06],
  HINT_SIZE = 54,
  BEAMS = 7;

let isRunning = false,
  lastTime = 0;

/** It runs until the opening ends. */
export function startFrames() {
  if (isRunning) return;
  isRunning = true;
  lastTime = performance.now();
  requestAnimationFrame(frame);
}

function frame(now) {
  if (!page.isOpen) {
    isRunning = false;
    page.effects.begin(); // leaves an empty canvas
    return;
  }
  requestAnimationFrame(frame);
  const seconds = clamp((now - lastTime) / 1000, 0.001, 0.2);
  lastTime = now;
  opening.time += seconds;
  opening.now = now;
  PHASES[opening.phase]?.(seconds);
  drawEffects(seconds, now);
  dimLights(seconds, now);
  shakeDeck(seconds);
  if (opening.deck) moveCards(seconds, now);
  letItSnow(seconds);
}

/** The canvas above the cards. When there is nothing on it, it is emptied once and then left alone. */
function drawEffects(seconds, now) {
  const { effects } = page,
    { bag } = opening,
    isBusy = bag || effects.bits.length || opening.hint;
  pace.frame(now, 'fx');
  if (!isBusy && !opening.wasBusy) return;
  effects.size(view.width, view.height);
  effects.begin();
  if (bag) drawBag(bag, now / 1000);
  effects.flat(() => {
    if (bag) drawLeak(bag);
    effects.run(seconds);
    if (bag) opening.way.draw?.(effects, seconds);
    if (opening.hint) drawHint(opening.hint, opening.hintStrength);
  });
  opening.wasBusy = isBusy;
}

/** It hangs there and moves a little, as in a draft, until the seam is open. */
function drawBag(bag, time) {
  const { tremble = 0 } = bag; // in pixels
  page.effects.sack(
    {
      ...bag,
      x: bag.x + random(tremble, -tremble),
      y:
        bag.y +
        random(tremble, -tremble) +
        bag.up * bag.up * view.height * 0.9 +
        (bag.front < 1 ? Math.sin(time * 1.5) * 4 : 0),
      rz: bag.rz + Math.sin(time * 0.9) * 0.012,
      dir: bag.dir * (Math.cos(bag.ry) < 0 ? -1 : 1),
    },
    time,
  );
}

/** Light comes out of the seam, exactly as wide as it is open. */
function drawLeak(bag) {
  const { effects } = page,
    width = bag.front * bag.w * 0.9,
    strength = bag.hot * (1 - (bag.fade || 0));
  if (width < 4 || strength < 0.02) return;
  const middle = bag.x - bag.dir * bag.w * 0.46 + (bag.dir * width) / 2,
    y = bag.y - bag.h * 0.408;
  effects.put('dot', middle, y, width * 1.5 + 50, 46 + bag.h * 0.24 * strength, 0, bag.ink, 0.75 * strength, 1);
  effects.put('dot', middle, y, width * 1.1 + 20, 26, 0, WHITE, 0.85 * strength, 1);
  for (let i = 0; i < BEAMS; i++) {
    const along = (i + 0.5) / BEAMS,
      side = along - 0.5;
    if (along > bag.front) break;
    const x = bag.x + bag.dir * bag.w * 0.9 * side,
      flicker = 0.5 + 0.5 * Math.sin(opening.now / 260 + i * 2.1),
      length = bag.h * (0.24 + 0.34 * flicker) * strength;
    effects.put(
      'beam',
      x + side * length * 0.5 * bag.dir,
      y - length * 0.46,
      bag.w * 0.2,
      length,
      side * 0.9 * bag.dir,
      bag.ink,
      0.42 * strength * (0.5 + 0.5 * flicker),
      1,
    );
  }
}

function drawHint([x, y], strength) {
  const { effects } = page,
    below = y + HINT_SIZE * 0.3;
  effects.put('paw', x + 1, below + 3, HINT_SIZE + 10, HINT_SIZE + 10, -0.2, SHADOW, 0.8 * strength, 0);
  effects.put('paw', x, below, HINT_SIZE, HINT_SIZE, -0.2, WHITE, strength, 0);
}

/** The lights run after what they should be. */
function dimLights(seconds, now) {
  const follow = (from, to, speed) => mix(from, to, 1 - Math.exp(-seconds * speed));
  opening.darknessNow = follow(opening.darknessNow ?? opening.darkness, opening.darkness, 7);
  elements.dim.style.opacity = opening.darknessNow.toFixed(3);
  opening.lampNow = follow(opening.lampNow ?? 0, opening.lamp, 8);
  elements.lamp.style.opacity = (opening.lampNow * (0.9 + 0.1 * Math.sin(now / 420))).toFixed(3);
  opening.raysNow = follow(opening.raysNow ?? 0, opening.rays, 5);
  elements.rays.style.opacity = (opening.raysNow * 0.55).toFixed(3);
}

function shakeDeck(seconds) {
  const { style } = elements.deck;
  opening.shaking *= Math.exp(-seconds * 7.5);
  const most = opening.shaking;
  if (most > 0.4) {
    style.translate = `${random(most, -most) * 0.4}px ${random(most, -most) * 0.4}px`;
    opening.isShifted = true;
  } else if (opening.isShifted) {
    style.translate = '';
    opening.isShifted = false;
  }
}

/** The pack's own weather. Most of it while the pack is shut, none in the dark. */
function letItSnow(seconds) {
  if (page.isCalm || opening.phase === 'dark' || opening.phase === 'wake') return;
  const { falling, colors } = opening.pack,
    { shape, perSecond, speed, size, sway } = falling,
    isFalling = speed > 0,
    isPaper = shape === 'solid';
  if (Math.random() >= seconds * perSecond * (opening.phase === 'pack' ? 1 : 0.4)) return;
  page.effects.bit(shape, random(view.width), isFalling ? -14 : random(view.height), {
    vy: speed * random(1.4, 0.7),
    d: 0,
    s: size * random(1.3, 0.5),
    sw: sway,
    life: isFalling ? 14 : 3.4,
    a: isFalling ? 0.8 : 0.7,
    vr: random(1, -1),
    flip: isPaper ? 5 : 0,
    q: isPaper ? 0.5 : 1,
    c: colors[(Math.random() * colors.length) | 0],
    add: shape === 'dot' || shape === 'spark' ? 1 : 0,
  });
}
