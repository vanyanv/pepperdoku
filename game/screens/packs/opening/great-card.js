// The best card of a pack, if it is a good one: the lights go out, and it lies face down. Pepper's eyes say how good. The finger turns it over.
import { FINGER_CARDS } from '../../../data/finger-cards.js';
import { chord } from '../../../sound/live-engine.js';
import { getTune, playTune } from '../../../sound/recorded-sounds.js';
import { glColorOf } from '../../../lib/colors.js';
import { clamp, mix } from '../../../lib/math.js';
import { handSounds } from '../../../sound/opening-sounds.js';
import { startFilm, wakeCard } from './opening-cards.js';
import { burst, flash, say, setButtons, shake, showHint, tintEyes, tintLights } from './opening-words.js';
import { leave } from './opening-end.js';
import { between, ease, easeOut, part, random, spring } from './opening-movement.js';
import { glowOf, isGreat, PARENTS, rarityOf, roomOf, TRUMPET } from './opening-packs.js';
import { buzz, elements, page } from './opening-page.js';
import { insets, opening, view } from './opening-state.js';
import { showNineEyes } from './nine-eyes.js';

const EYES_AT_FIRST = '#ccff2e',
  HALF_TURN = Math.PI,
  HEARTBEAT_MS = 950,
  PRINT_WITHIN = 7, // seconds. Nothing but the print can be turned over, so without it the five cards are shown
  TOP_RARITY = 7; // rarer than this: everything is larger and comes in three waves

/** Starts the turn by itself, as if by a finger. */
export function turnBySelf() {
  if (!opening.isTurned) opening.autoTurn ||= 0.001;
}

/** The lights go out. Only her eyes, in the color of what she found. Then the card, face down. */
export function goDark(item) {
  const { card } = item,
    { run } = page;
  for (const bit of page.effects.bits) bit.life = Math.min(bit.life, bit.age + 0.35);
  Object.assign(opening, {
    phase: 'dark',
    time: 0,
    best: item,
    turned: 0, // how far over the edge, 0 to 1
    look: [0, 0],
    lookTo: [0, 0],
    isCardUp: false,
    sinceBlink: 0,
    rays: 0,
    lamp: 0,
    eyeColor: glowOf(card),
  });
  item.y = view.height;
  say('');
  setButtons();
  handSounds.dark();
  tintEyes(EYES_AT_FIRST);
  elements.night.style.visibility = 'visible';
  showNineEyes(true);
  if (card.id === TRUMPET) getTune('a/tune.mp3');
  elements.room.src = roomOf(card);
  startFilm(item);
  opening.heartbeat = setInterval(() => {
    if (run !== page.run || opening.phase !== 'dark' || opening.isTurned) return clearInterval(opening.heartbeat);
    handSounds.lub();
    buzz([12, 90, 10]);
    opening.thump = 1;
  }, HEARTBEAT_MS);
}

/* ---------- it is turned ---------- */

/** How rare it is, is never written: the light, the rain, the sound and the waves of it say so. */
function celebrate(card) {
  const { effects } = page,
    rarity = rarityOf(card),
    isTop = rarity > TOP_RARITY,
    color = glColorOf(glowOf(card)),
    { centerX, centerY, cardWidth } = view;
  tintLights(glowOf(card));
  buzz(isTop ? [40, 30, 60, 30, 140] : [30, 30, 80]);
  handSounds.best(rarity);
  if (card.r === 6) handSounds.mew(1.25);
  shake(isTop ? 24 : 16);
  flash(1, isTop ? 900 : 620);
  if (elements.room.getAttribute('src')) elements.room.className = 'go';
  burst(isTop ? 90 : 60, 760, { g: 380, d: 0.9, life: 1.7, sz: 28 });
  burst(30, 620, { k: 'spark', add: 1, g: 0, d: 1.5, sz: 46, life: 1.3, col: color });
  for (let i = 0; i < (isTop ? 3 : 2); i++)
    effects.bit('ring', centerX, centerY, {
      s: cardWidth * 0.8,
      grow: 4,
      vr: 0,
      c: color,
      life: 0.9,
      age: -i * 0.13,
      add: 1,
      a: 0.7,
    });
  if (rarity === 5 || rarity === 9) rainGold();
  if (card.r === 6) raiseHearts();
  // The rarest come in three waves.
  for (let i = 1; i < (isTop ? 4 : rarity > 4 ? 2 : 1); i++)
    whileOpen(i * 380, () => {
      flash(0.5, 500);
      shake(14);
      buzz(40);
      burst(34, 700, { k: 'spark', add: 1, g: 0, d: 1.2, sz: 52, life: 1.5, col: color });
      effects.bit('ring', centerX, centerY, {
        s: cardWidth * 0.9,
        grow: 4.6,
        vr: 0,
        c: color,
        life: 1,
        add: 1,
        a: 0.8,
      });
    });
}

/** Does it after so many milliseconds, if this opening is still going on. With less motion it happens at once. */
function whileOpen(ms, work) {
  const { run } = page;
  setTimeout(
    () => {
      if (run === page.run && page.isOpen) work();
    },
    page.isCalm ? 0 : ms,
  );
}

const GOLD = [
    [1, 0.8, 0.25],
    [1, 0.95, 0.65],
    [0.8, 0.55, 0.1],
  ],
  PINK = [
    [1, 0.55, 0.78],
    [1, 0.85, 0.92],
  ];
function rainGold() {
  for (let i = 0; i < 90; i++)
    page.effects.bit('solid', random(view.width), random(-10, -view.height), {
      vy: random(230, 110),
      d: 0,
      s: random(14, 5),
      q: 0.7,
      flip: random(9, 4),
      life: 5,
      sw: 40,
      c: GOLD[i % GOLD.length],
    });
}
function raiseHearts() {
  for (let i = 0; i < 30; i++)
    page.effects.bit('heart', random(view.width), view.height + random(200), {
      vy: random(-150, -420),
      d: 0.1,
      s: random(38, 14),
      sw: 40,
      r: 0,
      vr: 0,
      life: 3,
      c: PINK[i % PINK.length],
    });
}

function addParentLine(card) {
  const line = document.createElement('p');
  line.id = 'kin';
  line.textContent = PARENTS[card.id];
  line.style.top = view.centerY + view.cardHeight * 0.5 + 8 + 'px';
  elements.deck.after(line);
}

function reveal() {
  const item = opening.best,
    { card } = item,
    isTop = rarityOf(card) > TOP_RARITY;
  opening.isTurned = true;
  wakeCard(item);
  opening.sinceTurned = 0;
  opening.pointer = null;
  elements.night.classList.remove('lit');
  showNineEyes(false);
  if (item.film != null && item.video?.readyState) {
    // the film begins with the turn
    item.video.currentTime = 0;
    item.video.play().catch(() => {});
  }
  opening.lamp = 1;
  opening.rays = isTop ? 1 : 0.8;
  clearInterval(opening.heartbeat);
  opening.purr.stop();
  opening.hum.stop();
  celebrate(card);
  item.element.animate(page.isCalm ? [] : [{ scale: 1 }, { scale: isTop ? 1.16 : 1.1, offset: 0.22 }, { scale: 1 }], {
    duration: isTop ? 1100 : 700,
    easing: 'cubic-bezier(.2,.7,.3,1)',
  });
  say(...newsOf(item), [card.name, card.kind, PARENTS[card.id]].filter(Boolean).join(', '), card);
  nameForReaders(item);
  if (card.id === TRUMPET) setTimeout(playTune, 700);
  whileOpen(1250, () => {
    opening.phase = 'shown';
    opening.at = opening.deck.length - 1;
    item.foil.tilt(null);
    elements.night.style.visibility = 'hidden';
    if (PARENTS[card.id] && !view.isSideways) addParentLine(card);
    setButtons(['See them all', leave, true]);
  });
}

/** The two lines over a card: whether it is new, and which one of the five it is, or what a finger can do with it. */
export const newsOf = item => [
  item.card.fresh ? 'New' : 'You have this one',
  FINGER_CARDS[item.card.id]?.does || `${opening.deck.indexOf(item) + 1} of ${opening.deck.length}`,
];

/** A screen reader calls the card by its name. */
export function nameForReaders({ element, card }) {
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', card.name);
}

/** With less motion nothing lies face down. */
export const startsFaceDown = card => isGreat(card) && !page.isCalm;

/* ---------- every frame in the dark ---------- */

/** How far her eyes are open: shut, open, one blink, and then a blink now and again. */
function eyesOpen(time, seconds) {
  if (time < 0.55) return 0;
  if (time < 0.8) return easeOut(between(time, 0.55, 0.8));
  if (time < 1.15) return 1;
  if (time < 1.3) return Math.abs(between(time, 1.15, 1.3) * 2 - 1);
  opening.nextBlink ??= random(5, 2.6);
  if (opening.sinceBlink > opening.nextBlink) {
    opening.sinceBlink = 0;
    opening.nextBlink = random(5, 2.4);
  }
  opening.sinceBlink += seconds;
  return opening.sinceBlink < 0.16 ? Math.abs(opening.sinceBlink / 0.08 - 1) : 1;
}

/** After the first blink they shine in the color of what she found. */
function lightEyes() {
  const isTop = rarityOf(opening.best.card) > TOP_RARITY;
  opening.areEyesLit = true;
  tintEyes(opening.eyeColor);
  elements.night.classList.add('lit');
  tintLights(opening.eyeColor);
  chord([isTop ? 262 : 330, isTop ? 392 : 495], 0.9, 0.1, 0.09);
  buzz(20);
}

function raiseCard() {
  opening.isCardUp = true;
  opening.cardUpAt = opening.time;
  say('She found something', 'Turn it over');
  setButtons(['Turn it for me', turnBySelf]);
  handSounds.slide();
}

function moveFace(seconds, open) {
  const { face } = elements,
    { time, look, lookTo, isTurned, sinceTurned } = opening,
    size = opening.faceSize,
    way = opening.isCardUp ? easeOut((time - opening.cardUpAt) / 0.6) : 0,
    above = Math.max(insets.top + 66 + 18 * insets.text, view.centerY - view.cardHeight * 0.47 - size * 0.058),
    eyeLine = mix(view.height * 0.42, above, view.isSideways ? 0 : way);
  for (const i of [0, 1]) look[i] = mix(look[i], lookTo[i], 1 - Math.exp(-seconds * 9));
  const left = (look[0] * 7).toFixed(2),
    top = (eyeLine - size * 0.416 + look[1] * 5).toFixed(2),
    scale = (1 + opening.turned * 0.05 + opening.thump * 0.012).toFixed(4);
  face.style.transform = `translate(${left}px,${top}px) scale(${scale})`;
  const [fur, happy, leftEye, rightEye] = face.children;
  fur.style.opacity = isTurned ? 0 : 0.5 * between(time, 0.8, 1.7);
  happy.style.opacity = isTurned ? 1 - between(sinceTurned, 0.25, 0.5) : 0;
  for (const eye of [leftEye, rightEye]) {
    eye.style.transform = `scale(1.1,${(1.1 * open * (1 + opening.turned * 0.16)).toFixed(3)})`;
    eye.style.opacity = isTurned ? 0 : 1;
  }
}

/** The card turns after the finger, or by itself. Past its edge there is no way back. */
function turnCard() {
  const { foil } = opening.best,
    { soot } = elements,
    before = opening.turned;
  foil.turn(HALF_TURN + (opening.want || 0));
  const turned = part(Math.abs(foil.where - HALF_TURN) / (HALF_TURN / 2));
  opening.turned = turned;
  if (Math.floor(turned * 9) > Math.floor(before * 9)) {
    handSounds.edge(turned);
    buzz(6);
  }
  opening.lamp = turned * 1.1;
  opening.rays = turned * turned;
  opening.hum.set(turned, 100 + turned * 220);
  soot.style.opacity = (1 - turned * 0.42).toFixed(3);
  if (turned > 0.97) {
    foil.turn(HALF_TURN + Math.sign(opening.want || 1) * HALF_TURN);
    soot.style.opacity = '';
    reveal();
  }
}

const HINT = { every: 1.9, seenFor: 1.35, moveFor: 1.05 };

export function darkFrame(seconds) {
  const item = opening.best,
    { time, pointer } = opening;
  opening.faceSize = elements.face.offsetWidth || 400; // asked before anything is written, so the page is not laid out twice
  if (opening.isTurned) opening.sinceTurned += seconds;
  elements.night.style.opacity = opening.isTurned ? 1 - between(opening.sinceTurned, 0, 0.5) : easeOut(time / 0.3);
  opening.darkness = 0.95;
  opening.thump = (opening.thump || 0) * Math.exp(-seconds * 6);
  const open = eyesOpen(time, seconds);
  if (time > 1.22 && !opening.areEyesLit) lightEyes();
  if (time > 1.75 && !opening.isCardUp) {
    if (!item.isPicture) raiseCard();
    else if (time > PRINT_WITHIN) return leave(); // until its print is there she only looks
  }
  opening.purr.set(opening.isTurned ? 0 : Math.min(1, time * 0.8));
  moveFace(seconds, open);
  if (opening.isCardUp) {
    // it comes up from below, breathing
    const { isTurned, thump, turned } = opening;
    spring(item, 'y', isTurned ? 0 : Math.sin(time * 2.1) * 5, isTurned ? 120 : 70, isTurned ? 12 : 11, seconds);
    spring(item, 's', isTurned ? 1 : 0.9 + thump * 0.012 + turned * 0.06, 170, 13, seconds);
  }
  if (!opening.isTurned) {
    if (opening.autoTurn) {
      opening.autoTurn += seconds;
      opening.want = HALF_TURN * ease(opening.autoTurn / 1.5);
    } else if (!pointer) opening.want = 0;
    if (opening.isCardUp) turnCard();
  }
  const isBusy = pointer || opening.autoTurn || !opening.isCardUp || opening.isTurned;
  opening.idle = isBusy ? 0 : opening.idle + seconds;
  opening.hint = null;
  if (opening.idle > 1.1)
    showHint(opening.idle - 1.1, HINT, way => [
      view.centerX + mix(-0.42, 0.42, ease(way)) * view.cardWidth,
      view.centerY + view.cardHeight * 0.2,
    ]);
}

/* ---------- the finger ---------- */

/** across: how far it has gone. She looks where it is. */
export function pullGreatCard({ x, y }, across) {
  if (opening.isTurned) return;
  opening.want = clamp(across / (view.cardWidth * 0.82), -1, 1) * HALF_TURN * 0.56;
  opening.lookTo = [
    clamp(((x - view.centerX) / view.cardWidth) * 2, -1, 1),
    clamp((y - view.centerY) / view.cardHeight, -1, 1),
  ];
}

export function dropGreatCard(pointer, isTap) {
  if (opening.isTurned) return;
  opening.lookTo = [0, 0];
  if (isTap) turnBySelf();
  else if ((Math.abs(pointer.speedX) > 600 && pointer.farthest > 30) || opening.turned > 0.8) {
    opening.autoTurn = 1.5; // at once
    opening.want = Math.sign(pointer.x - pointer.startX) * HALF_TURN;
  }
}
