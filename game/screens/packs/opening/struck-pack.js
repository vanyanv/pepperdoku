// A pack that lightning opens: each tap is a strike, the cracks grow from where it hit, and with the third one it bursts. Behind it somebody was asleep.
import { clamp, mix } from '../../../lib/math.js';
import { handSounds } from '../../../sound/opening-sounds.js';
import { layCards } from './cards-out.js';
import { showCard } from './deck-steps.js';
import { makeBolt } from './lightning.js';
import { between, random, spring } from './opening-movement.js';
import { glowOf } from './opening-packs.js';
import { buzz, elements, page } from './opening-page.js';
import { opening, view } from './opening-state.js';
import { animate, burst, flash, say, setButtons, shake, showHint, tintLights } from './opening-words.js';
import { holdBag, letBagSpin, spinBag, turnBag } from './pack-steps.js';
import { showAwake, skipWaking, wakeWorld } from './woken-world.js';

const NEEDED = 3,
  CRACKED = [0, 0.28, 0.62, 1], // after so many strikes
  WORDS = ['', 'Two more', 'One more. She is waking up'],
  BETWEEN = 0.42, // seconds: a faster tap is not counted
  BY_ITSELF = 0.8, // seconds between two strikes of the button
  HOLDS = 0.5, // seconds from the last strike until it bursts
  FLIES = 0.95, // seconds from there until the film
  LIME = [0.78, 0.94, 0.29],
  HINT = { every: 1.5, seenFor: 1.1, moveFor: 0.5 },
  RISES = [
    { translate: '0 90vh', scale: 0.7 },
    { translate: '0 0', scale: 1 },
  ];

/** x, y: where, in CSS pixels */
function strike(x, y) {
  const { bag, time, glow } = opening,
    strikes = (opening.strikes || 0) + 1;
  if (strikes > NEEDED || time - (opening.struckAt ?? -1) < BETWEEN) return;
  Object.assign(opening, { strikes, struckAt: time });
  const across = clamp((x - bag.x) / bag.w, -0.36, 0.36),
    down = clamp((y - bag.y) / bag.h, -0.38, 0.38),
    at = [bag.x + across * bag.w, bag.y + down * bag.h],
    isLast = strikes === NEEDED,
    ink = isLast ? glow : LIME; // the last one already has the color of the best card
  bag.struck.hit = [0.5 + across, 0.5 + down];
  bag.face = Math.round(bag.face / 2) * 2; // its front
  bag.ink = ink;
  bag.vrz = -across * 5;
  bag.kick = 1;
  opening.bolts = [makeBolt([x + random(140, -140), -30], at, 15 + strikes * 5, ink)];
  if (strikes > 1) opening.bolts.push(makeBolt([random(view.width), -30], at, 15, ink));
  tintLights(isLast ? glowOf(opening.hand.at(-1)) : '#c8f04a');
  flash(0.35 + strikes * 0.15, 380);
  shake(7 + strikes * 5);
  handSounds.thunder(0.5 + strikes * 0.17);
  buzz(30 + strikes * 25);
  burst(14 + strikes * 6, 380 + strikes * 90, { k: 'spark', add: 1, sz: 30, g: 200, col: ink }, ...at);
  say(opening.pack.name, WORDS[strikes]);
  if (isLast) setButtons();
}

/** While the pack hangs there */
function strikeFrame(seconds) {
  const { bag, pointer, strikes = 0, time } = opening,
    since = time - (opening.struckAt ?? time),
    follow = 1 - Math.exp(-seconds * 9);
  turnBag(bag, pointer, seconds);
  spring(bag, 'rz', 0, 160, 9, seconds);
  bag.kick = (bag.kick || 0) * Math.exp(-seconds * 7);
  bag.rx += bag.kick * 0.24;
  bag.struck ||= { crack: 0, glow: 0, gone: 0, hit: [0.5, 0.5] }; // it is made of its pieces from the start, so nothing jumps at the first strike
  bag.struck.crack = mix(bag.struck.crack, CRACKED[strikes], follow);
  bag.struck.glow = mix(bag.struck.glow, strikes * 0.2, follow);
  opening.lamp = strikes * 0.26;
  opening.hint = null;
  if (strikes === NEEDED) {
    if (since > HOLDS) burstOpen();
    return;
  }
  if (opening.autoStrike && (!strikes || since > BY_ITSELF))
    strike(bag.x + random(0.3, -0.3) * bag.w, bag.y + random(0.3, -0.3) * bag.h);
  opening.idle = pointer || opening.autoStrike ? 0 : opening.idle + seconds;
  if (opening.idle > 1.1 && !page.isCalm)
    showHint(opening.idle - 1.1, HINT, way => [bag.x + 14, bag.y + 30 - 18 * Math.sin(Math.min(1, way) * Math.PI)]);
}

/** With less motion nothing is struck: it is simply open. */
async function openCalmly() {
  Object.assign(opening, { phase: 'burst', time: 0, bag: null, pointer: null });
  setButtons();
  handSounds.open(0);
  showAwake(opening.pack);
  await dealFromHer();
}

function burstOpen() {
  const { bag, glow } = opening;
  Object.assign(opening, { phase: 'burst', time: 0, pointer: null });
  flash(0.95, 620);
  shake(22);
  handSounds.thunder(1.2);
  handSounds.shatter();
  buzz([60, 30, 120]);
  say('');
  burst(54, 900, { k: 'spark', add: 1, g: 160, sz: 40, life: 1.5 }, bag.x, bag.y);
  burst(26, 620, { k: 'dot', add: 1, g: 0, d: 1.3, sz: 52, life: 1.2, col: glow }, bag.x, bag.y);
}

/** The pieces fly off, past the one who looks. */
export function burstFrame(seconds) {
  const { bag, time } = opening;
  opening.hint = null;
  if (!bag) return;
  bag.struck.gone += seconds;
  bag.fade = between(time, 0.6, FLIES);
  opening.lamp = 1 - time;
  if (time > FLIES) wakeHer();
}

async function wakeHer() {
  const { run } = page;
  Object.assign(opening, { phase: 'wake', time: 0, bag: null, lamp: 0, darkness: 0 });
  setButtons(['Skip', skipWaking]);
  await wakeWorld(opening.pack);
  if (run !== page.run) return;
  showAwake(opening.pack);
  await dealFromHer();
}
/** She has the stage to herself. */
export function wakeFrame() {
  opening.hint = null;
}

/** The five cards rise from below, in front of her. */
async function dealFromHer() {
  setButtons();
  opening.darkness = 0.84;
  if (!(await layCards())) return;
  showCard(0);
  animate(elements.deck, RISES, { duration: 640, easing: 'cubic-bezier(.2,.9,.25,1)' });
  handSounds.thud();
}

export const STRIKE = {
  hint: 'Strike it three times',
  itself: 'Strike it for me',
  darkness: 0.06,
  frame: strikeFrame,
  take(pointer) {
    if (opening.autoStrike || opening.strikes === NEEDED) return false;
    holdBag(pointer);
    return true;
  },
  pull: spinBag,
  drop(pointer, isTap) {
    if (!isTap) return letBagSpin(pointer);
    if (page.isCalm) openCalmly();
    else if (opening.time > 0.3) strike(pointer.x, pointer.y);
  },
  doItself() {
    if (page.isCalm) openCalmly();
    else if (!opening.autoStrike) {
      opening.autoStrike = true;
      setButtons();
    }
  },
};
