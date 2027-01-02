// A pack that flies: hold it, and its engines charge while somebody counts down. Then the black hole behind it draws it out like a thread and swallows it. In there somebody was asleep.
import { clamp, mix } from '../../../lib/math.js';
import { glColorOf } from '../../../lib/colors.js';
import { handSounds } from '../../../sound/opening-sounds.js';
import { openCalmly, wakeHer } from './behind-pack.js';
import { random } from './opening-movement.js';
import { glowOf } from './opening-packs.js';
import { buzz, elements, page } from './opening-page.js';
import { opening, view } from './opening-state.js';
import { animate, burst, flash, say, setButtons, shake, showHint, tintLights } from './opening-words.js';
import { turnBag } from './pack-steps.js';

const CHARGES = 2.3, // seconds from nothing to full
  LOSES = 1.1, // of its charge in a second, when nobody holds it
  COUNT = 3,
  FALLS = 1.15, // seconds until the hole has swallowed it
  QUIET = 0.3, // seconds from there until the film
  ZOOM = { charged: 0.05, there: 0.3 }, // how much nearer the hole comes
  HOLE = { down: 0.262, shape: 1910 / 1080 }, // where it is in the picture of its world, and how high that is for its width
  FLAME = glColorOf('#ff7a2a'),
  HOT = glColorOf('#ffe2a8'),
  STARS = { many: 70, slow: 0.05, fast: 1.5, long: 0.16, near: 0.06 },
  HINT = { every: 2.4, seenFor: 1.9, moveFor: 0.35 },
  POPS = [
    { transform: 'scale(1.7)', opacity: 0 },
    { transform: 'none', opacity: 1 },
  ];

/** The middle of the hole, in CSS pixels */
function findHole() {
  const { offsetWidth, offsetHeight, offsetTop } = elements.world.children[1],
    high = Math.max(offsetHeight, offsetWidth * HOLE.shape);
  return [view.centerX, offsetTop + offsetHeight / 2 + (HOLE.down - 0.5) * high];
}

/** The world comes nearer, around the hole. amount: 0 = as it is */
function comeNearer(amount) {
  const { style } = elements.world;
  style.transformOrigin = opening.hole ? opening.hole.map(at => at + 'px').join(' ') : '';
  style.scale = amount ? 1 + amount : '';
}

/* ---------- the stars stream past, out of the hole ---------- */

const newStar = (far = 1) => ({ angle: random(6.283), wide: random(1, 0.12), far, hot: random() });
/** speed: 0 they hang there, 1 as fast as light */
function drawStars(effects, seconds, speed) {
  opening.stars ||= Array.from({ length: STARS.many }, () => newStar(random(1, STARS.near)));
  const [x, y] = opening.hole,
    reach = view.height * 0.14;
  opening.stars.forEach((star, i) => {
    star.far -= seconds * mix(STARS.slow, STARS.fast, speed * speed);
    if (star.far < STARS.near) opening.stars[i] = star = newStar();
    const at = (star.wide * reach) / star.far,
      tail = (star.wide * reach) / (star.far + STARS.long * speed),
      long = at - tail + 3,
      middle = (at + tail) / 2,
      strength = Math.min(1, (1 - star.far) * 4) * (0.35 + 0.65 * speed),
      ink = star.hot > 0.5 ? HOT : FLAME,
      thick = mix(4, 13, 1 - star.far);
    effects.put(
      'dot',
      x + Math.cos(star.angle) * middle,
      y + Math.sin(star.angle) * middle,
      long * 1.5,
      thick,
      star.angle,
      ink,
      strength,
      1,
    );
  });
}

/* ---------- it is held ---------- */

const isHeld = () => opening.autoLaunch || (opening.pointer?.kind === 'launch' && !page.isCalm);

function countDown(charge) {
  const left = isHeld() ? COUNT - Math.floor(charge * COUNT) : 0;
  if (left === (opening.countedTo || 0)) return;
  opening.countedTo = left;
  if (left) {
    say(String(left), opening.autoLaunch ? 'Here she goes' : 'Keep holding');
    elements.words.className = 'count';
    animate(elements.words.firstElementChild, POPS, { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    handSounds.count();
    buzz(18);
  } else say(opening.pack.name, LAUNCH.hint);
}

/** What the engines blow out at the lower end, more and more of it */
function blowFlames({ x, y, w, h }, charge, seconds) {
  if (Math.random() > seconds * 70 * charge) return;
  page.effects.bit(Math.random() < 0.7 ? 'dot' : 'spark', x + random(w * 0.3, -w * 0.3), y + h * 0.47, {
    vx: random(60, -60),
    vy: random(520, 240) * (0.5 + charge),
    s: random(54, 20) * (0.6 + charge * 0.6),
    life: random(0.6, 0.25),
    c: Math.random() < 0.4 ? HOT : FLAME,
    a: 0.8,
    add: 1,
    grow: 0.8,
  });
}

/** While the pack hangs there */
function chargeFrame(seconds) {
  const { bag, pointer } = opening,
    charge = (opening.charge = clamp((opening.charge || 0) + seconds * (isHeld() ? 1 / CHARGES : -LOSES), 0, 1));
  opening.hole ||= findHole();
  turnBag(bag, pointer, seconds);
  bag.face = Math.round(bag.face / 2) * 2; // its front
  Object.assign(bag, { ink: FLAME, tremble: charge * charge * 9 });
  bag.flies = { glow: charge, hole: [...opening.hole, 0] };
  opening.lamp = charge * 0.5;
  opening.hum.set(charge && 0.25 + charge * 0.75, 55 + charge * charge * 190);
  comeNearer(charge * charge * ZOOM.charged);
  blowFlames(bag, charge, seconds);
  countDown(charge);
  opening.hint = null;
  if (charge === 1) {
    launch();
    return;
  }
  opening.idle = charge ? 0 : opening.idle + seconds;
  if (opening.idle > 1.1 && !page.isCalm)
    showHint(opening.idle - 1.1, HINT, way => [bag.x + 14, bag.y + 54 - 24 * Math.min(1, way)]);
}

/* ---------- the hole takes it ---------- */

function launch() {
  const { bag, glow } = opening;
  Object.assign(opening, { phase: 'burst', time: 0, pointer: null });
  bag.ink = glow; // from here on everything has the color of the best card
  tintLights(glowOf(opening.hand.at(-1)));
  opening.hum.stop();
  say('Dinner time');
  setButtons();
  handSounds.launch(FALLS);
  buzz([30, 30, 160]);
  flash(0.5, 420);
  burst(40, 760, { k: 'dot', add: 1, g: 300, sz: 46, life: 1, col: [FLAME, HOT] }, bag.x, bag.y + bag.h * 0.45);
}

function fallFrame() {
  const { bag, time, hole, glow } = opening,
    gone = Math.min(1, time / FALLS);
  opening.hint = null;
  if (!bag) return;
  bag.tremble = 9 * (1 - gone);
  bag.flies.hole = [...hole, gone];
  opening.lamp = 0.5 + gone * 0.5;
  comeNearer(mix(ZOOM.charged, ZOOM.there, gone ** 3));
  if (gone === 1 && !opening.isSwallowed) {
    opening.isSwallowed = true;
    bag.fade = 1;
    bag.stripA = 0;
    flash(0.95, 620);
    shake(14);
    handSounds.thud();
    buzz(60);
    say('');
    burst(44, 820, { k: 'spark', add: 1, g: 0, sz: 38, life: 1.3 }, ...hole);
    burst(20, 560, { k: 'dot', add: 1, g: 0, d: 1.3, sz: 54, life: 1.1, col: glow }, ...hole);
  }
  if (time < FALLS + QUIET) return;
  comeNearer(0);
  wakeHer();
}

export const LAUNCH = {
  hint: 'Hold it to start the engines',
  itself: 'Launch it for me',
  darkness: 0,
  hangs: { height: 0.49, y: 0.6 }, // lower than the others, so that the hole is seen
  frame: chargeFrame,
  burst: fallFrame,
  draw(effects, seconds) {
    if (page.isCalm || !opening.hole) return;
    drawStars(effects, seconds, opening.phase === 'burst' ? 1 : opening.charge);
  },
  take(pointer) {
    if (opening.autoLaunch) return false;
    pointer.kind = 'launch';
    LAUNCH.pull(pointer);
    return true;
  },
  pull(pointer) {
    const { bag } = opening;
    pointer.leanX = clamp(((pointer.x - bag.x) / bag.w) * 1.4, -1, 1);
    pointer.leanY = clamp(((pointer.y - bag.y) / bag.h) * 1.4, -1, 1);
  },
  drop() {
    if (page.isCalm) openCalmly();
  },
  doItself() {
    if (page.isCalm) openCalmly();
    else {
      opening.autoLaunch = true;
      setButtons();
    }
  },
};
