// The pack: lean it, turn it round, pull along the top. The seam opens as far as the finger has gone, and stays there when it stops. Then the cards come out.
import { clamp, mix } from '../../../lib/math.js';
import { handSounds } from '../../../sound/opening-sounds.js';
import { DIM_LAMP, showCard } from './deck-steps.js';
import { startsFaceDown } from './great-card.js';
import { fitCard, takePrint } from './opening-cards.js';
import { leave } from './opening-end.js';
import { between, ease, part, spring } from './opening-movement.js';
import { glowOf, rarityOf } from './opening-packs.js';
import { buzz, elements, page } from './opening-page.js';
import { opening, view } from './opening-state.js';
import { burst, flash, say, setButtons, shake, showHint, tintLights } from './opening-words.js';
import { showNineEyes } from './nine-eyes.js';
import { wait } from '../../../lib/waiting.js';
import { inTime } from './quiet-work.js';

const WHITE = [1, 1, 1],
  TEETH = 26, // so many little jerks from one end of the seam to the other
  SEAM = 0.41; // how far above the middle of the bag the seam is, as a part of its height
const HINT = { every: 1.7, seenFor: 1.35, moveFor: 1.05 };

/** It hangs there, shut, and comes up from below. place: see bagPlace */
export const newBag = place => ({
  ...place,
  rx: 0,
  ry: -0.5,
  rz: 0,
  front: 0,
  dir: 1,
  open: 0,
  hot: 0,
  ink: WHITE,
  tx: 0,
  ty: 0,
  want: 0,
  up: 1,
  turn: 0,
  face: 0,
  puff: 0.1,
});

/** It leans with the finger, and a flick sends it round. */
function turnBag(bag, pointer, seconds) {
  const { time } = opening;
  if (time < 0.02) bag.up = 1;
  spring(bag, 'up', 0, 95, 13.5, seconds);
  if (pointer?.kind === 'spin') {
    bag.turn += (bag.turnTo - bag.turn) * (1 - Math.exp(-seconds * 26));
    bag.vturn = 0;
  } else spring(bag, 'turn', bag.face * Math.PI, 62, 9.5, seconds);
  bag.ry = bag.turn + bag.tx * 0.5 + (pointer ? 0 : Math.sin(time * 0.8) * 0.16) - (bag.up > 0.02 ? bag.up * 0.8 : 0);
  spring(bag, 'tx', pointer?.kind === 'tear' ? pointer.leanX * 0.22 : 0, 120, 14, seconds);
  spring(bag, 'ty', pointer ? pointer.leanY : 0, 120, 14, seconds);
  bag.rx = bag.ty * 0.42 + (pointer ? 0 : Math.sin(time * 0.63 + 1) * 0.07);
}

function tearTooth(bag) {
  const x = bag.x - bag.dir * bag.w * 0.5 + bag.dir * bag.w * bag.front,
    y = bag.y - bag.h * SEAM;
  handSounds.tooth(bag.front);
  buzz(5);
  page.effects.burst('tri', x, y, 3, 210, { g: 700, sz: 11, flip: 8, col: [[0.9, 0.93, 1], opening.glow] });
  page.effects.burst('spark', x, y, 2, 160, { g: 60, add: 1, sz: 20, life: 0.5, col: bag.ink });
  bag.vrz = (bag.vrz || 0) + bag.dir * 0.12;
}

/** The seam runs after the finger, a tooth at a time. */
function openSeam(bag, seconds) {
  const before = bag.front,
    gap = bag.want - before;
  if (gap <= 0) return opening.paper.set(0);
  const tooth = page.isCalm ? 1 : 0.55 + 0.45 * (Math.sin(before * 120) > -0.2),
    speed = Math.min(gap * 17, 5.4) * tooth;
  bag.front = Math.min(bag.want, before + speed * seconds + 0.0008);
  opening.paper.set(clamp(speed / 2.2, 0.1, 1), 1700 + bag.front * 2600);
  if (Math.floor(bag.front * TEETH) > Math.floor(before * TEETH)) tearTooth(bag);
}

function lightSeam(bag) {
  const { front } = bag;
  bag.open = ease(front * 1.2);
  bag.hot = Math.min(1, front * 1.5);
  bag.ink = mixParts([1, 0.97, 0.9], opening.glow, ease(between(front, 0.3, 0.8)));
  bag.puff = 0.1 + 0.03 * front;
  opening.darkness = 0.35 + 0.6 * front;
  opening.lamp = front * 0.4;
  if (front > 0.4 && !opening.isColorShown) {
    opening.isColorShown = true;
    tintLights(glowOf(opening.hand.at(-1)));
  }
  if (front > 0) opening.hum.set(front * 0.9, 90 + front * 130);
}
/** Between two colors of the graphics chip */
const mixParts = (from, to, way) => from.map((value, i) => mix(value, to[i], way));

export function packFrame(seconds) {
  const { bag, pointer } = opening;
  if (opening.autoTear) {
    opening.autoTear += seconds;
    bag.want = Math.max(bag.want, ease((opening.autoTear - 1.05) / 0.62));
    if (page.isCalm) bag.want = 1;
    bag.face = Math.round(bag.face / 2) * 2; // its front
  }
  turnBag(bag, pointer, seconds);
  openSeam(bag, seconds);
  spring(bag, 'rz', 0, 160, 12, seconds);
  lightSeam(bag);
  opening.hint = null;
  if (bag.front > 0.985) return tearOff();
  opening.idle = pointer || opening.autoTear ? 0 : opening.idle + seconds;
  if (opening.idle > 1.1 && !page.isCalm)
    showHint(opening.idle - 1.1, HINT, way => [
      bag.x + bag.dir * bag.w * mix(Math.max(-0.46, bag.front - 0.5), 0.5, ease(way)),
      bag.y - bag.h * SEAM,
    ]);
}

/* ---------- the seam gave way: what is inside comes out ---------- */

/** One printed card becomes one that lies on the table, under those before it. */
function layOnTable(item, place, count) {
  const card = opening.hand[place],
    element = document.createElement('div'),
    isFaceDown = place === count - 1 && startsFaceDown(card);
  element.className = 'card';
  element.append(item.canvas);
  element.style.zIndex = 20 - place;
  element.style.setProperty('--g', glowOf(card));
  elements.deck.append(element);
  fitCard(item);
  Object.assign(item, { card, element, x: 0, y: 0, r: 0, s: 1, light: 1, gone: 0, vx: 0, vy: 0, vr: 0, isFaceDown });
  item.foil.set(0, 0, isFaceDown ? 1 : 0);
  item.foil.render(performance.now());
  item.foil.draw();
  return item;
}

const PRINT_WITHIN = 260, // ms after the tear: nobody sees the difference, because the light is still bright
  GIVE_UP = 9000; // ms. Then the five cards are shown without all of this

/** The print of a card if it is made in time, otherwise its picture, and the print when it comes. */
async function cardInTime(picture, place) {
  const print = opening.prints[place],
    early = await Promise.race([print.catch(() => null), wait(PRINT_WITHIN)]);
  if (early) return early;
  const item = await Promise.any([picture, print]);
  if (!item.isPicture) return item;
  const { run } = page;
  print.then(
    made => run === page.run && !item.gone && takePrint(item, made),
    error => {
      console.warn('opening: ' + (error?.message || error));
      if (run === page.run && item.isFaceDown) leave(); // it can't be turned over without
    },
  );
  return item;
}

async function tearOff() {
  if (opening.phase !== 'pack') return;
  const { run } = page,
    { bag } = opening;
  Object.assign(opening, { phase: 'out', time: 0, pointer: null });
  showNineEyes(false);
  bag.front = bag.want = 1;
  opening.paper.stop();
  opening.hum.stop();
  buzz([25, 20, 60]);
  handSounds.rip();
  handSounds.open(rarityOf(opening.hand.at(-1)));
  say('');
  setButtons();
  shake(12);
  flash(0.75, 520);
  const y = bag.y - bag.h * SEAM,
    box = [bag.w * 0.4, 8],
    light = mixParts(opening.glow, WHITE, 0.4);
  burst(page.isCalm ? 0 : 46, 640, { dir: -1.57, spread: 2.2, box, g: 520, d: 1.1 }, bag.x, y);
  burst(page.isCalm ? 0 : 22, 420, { k: 'dot', dir: -1.57, spread: 2.6, add: 1, sz: 40, box, col: light }, bag.x, y);
  let items;
  try {
    items = await inTime(Promise.all(opening.pictures.map(cardInTime)), GIVE_UP);
  } catch (error) {
    console.warn('opening: ' + (error?.message || error));
    return run === page.run && leave();
  }
  if (run !== page.run) return;
  opening.deck = items.map((item, place) => layOnTable(item, place, items.length));
  opening.at = 0;
  opening.cardsFrom = opening.time;
  if (page.isCalm) {
    opening.bag = null;
    showCard(0);
  }
}

const BEAT = { from: 0.35, every: 0.9 }; // seconds
/** The cards are not drawn yet. Something wants out, so the torn bag never just hangs there. */
function beatWhileEmpty(bag, seconds) {
  const since = Math.max(0, opening.time - BEAT.from),
    strength = Math.min(1, since * 2),
    beat = since % BEAT.every,
    kick = Math.exp(-beat * 5) * strength;
  bag.hot = 0.8 + 0.2 * Math.sin(opening.now / 70) + kick * 0.35;
  bag.rz = Math.sin(opening.now / 24) * 0.035 * kick;
  bag.ry = bag.turn + Math.sin(since * 1.7) * 0.16 * strength;
  bag.rx = Math.sin(since * 1.3) * 0.07 * strength;
  opening.lamp = 0.7 + kick * 0.3;
  if (since === 0 || beat >= seconds || page.isCalm) return;
  const col = mixParts(opening.glow, WHITE, 0.3),
    box = [bag.w * 0.36, 6];
  buzz(8);
  burst(10, 380, { k: 'spark', dir: -1.57, spread: 1.8, add: 1, sz: 30, g: 60, box, col }, bag.x, bag.y - bag.h * SEAM);
}

const RISE_SECONDS = 0.62;
/** The cards rise out of the bag, and the bag drops away behind them. */
export function riseFrame(seconds) {
  const { bag, time } = opening;
  if (!bag) return;
  bag.puff = mix(bag.puff, 0.15, seconds * 6);
  bag.fly = [
    bag.dir * -time * 260 - bag.dir * time * time * 500,
    -time * 420 + time * time * 900,
    -bag.dir * time * 5.5,
    1,
  ];
  bag.stripA = 1 - between(time, 0.4, 0.7);
  for (const axis of ['rx', 'rz']) bag[axis] = mix(bag[axis], 0, seconds * 14);
  bag.turn = mix(bag.turn, Math.round(bag.turn / Math.PI) * Math.PI, seconds * 14);
  bag.ry = bag.turn;
  opening.darkness = 0.95;
  opening.lamp = 0.7;
  if (opening.cardsFrom == null) {
    beatWhileEmpty(bag, seconds);
    return;
  }
  const since = time - opening.cardsFrom;
  bag.half = true;
  if (bag.y <= view.height * 1.8) bag.y += (since > 0.3 ? (since - 0.3) * 3600 : since * 90) * seconds;
  bag.rz += since > 0.3 ? seconds * 0.5 * bag.dir : 0;
  bag.fade = between(since, 0.25, 0.6);
  opening.rising = since;
  if (since > 0.5 && !opening.hasLanded) {
    opening.hasLanded = true;
    handSounds.thud();
    buzz(22);
    shake(6);
  }
  if (since > RISE_SECONDS) {
    Object.assign(opening, { bag: null, rising: null, lamp: DIM_LAMP });
    showCard(0);
  }
}

/* ---------- the finger ---------- */

const leanUp = (bag, y) => clamp(((y - bag.y) / bag.h) * 1.4, -1, 1);

/** Near the seam it tears, everywhere else it turns the bag. */
export function takeBag(pointer) {
  const { bag } = opening,
    { x, y } = pointer,
    isAtSeam = y < bag.y - bag.h * 0.2 && Math.abs(x - bag.x) < bag.w * 0.95;
  pointer.kind = isAtSeam ? 'tear' : 'spin';
  pointer.turnBefore = bag.turn;
  bag.turnTo = bag.turn;
  pointer.leanY = leanUp(bag, y);
  pointer.openBefore = bag.front;
}

export function pullBag(pointer, across) {
  const { bag } = opening;
  pointer.leanY = leanUp(bag, pointer.y);
  if (pointer.kind === 'spin') {
    bag.turnTo = pointer.turnBefore + across / (bag.w * 0.62);
    return;
  }
  if (!bag.front && !bag.want && Math.abs(across) > 8) bag.dir = Math.sign(across);
  pointer.leanX = clamp(across / bag.w, -1, 1);
  if (pointer.farthest <= 8) return;
  // It opens to where the finger is, or as far as the finger has gone: whichever is more.
  const here = (((pointer.x - bag.x) * bag.dir) / bag.w + 0.5) * 1.04,
    gone = pointer.openBefore + (across * bag.dir) / (bag.w * 0.82);
  bag.want = Math.max(bag.want, part(Math.max(here, gone)));
}

export function dropBag(pointer, isTap) {
  const { bag } = opening;
  if (pointer.kind === 'tear') {
    opening.paper.set(0);
    if (bag.want > 0.74) bag.want = 1;
    else if (bag.front < 0.06) bag.want = bag.front = 0;
  } else if (!isTap) bag.face = Math.round((bag.turn + clamp(pointer.speedX / (bag.w * 0.62), -9, 9) * 0.16) / Math.PI);
  if (isTap && opening.time > 0.3) opening.autoTear ||= 0.7;
}
