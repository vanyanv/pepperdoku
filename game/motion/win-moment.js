// The one big moment: the square of the last Pepper opens and is the poster, and she is the big Pepper on it. Then the treats fill their row.
//   by the clock, in ms after the last Pepper was found: 40 the others hop, top to bottom   340 she jumps   470 her square opens   930 she stands   about 1420 the last treat is in
//   A tap, a key, a turned phone or another screen ends it at once: everything lies at its end already, the motion is only laid over it.
//   Less motion: nothing of this runs, parts/end-poster.js shows the poster at once.
// On a computer the board has the whole window and the poster has not. The window stays as it is (#app.field) until the next screen, and the poster lies in
// the middle of it: see board/end.css.
import { $, $$ } from '../lib/dom.js';
import { clamp } from '../lib/math.js';
import { E } from '../state/game.js';
import { currentScreen } from '../ui/current-screen.js';
import { moves } from '../ui/motion-slot.js';
import { wideWindow, landscape } from '../ui/display-mode.js';
import { EASE } from './easings.js';
import { rig } from './living-pepper.js';
import { app, boxOf } from './places.js';
import { timeline } from './springs.js';
import { treatsFly } from './treats-motion.js';

/** When her square opens. Six hops fit in before, on a large board eleven quicker ones. */
export const SQUARE_OPENS = 470;
/** When the poster is made, unseen: so that making it and moving it are the work of two different pictures. */
export const POSTER_MADE = SQUARE_OPENS - 70;
const DOOR_OPEN = 260, // ms after that, like all of these
  SHE_STANDS = 460,
  TIME_LANDS = 360;

/* ---------- the last Pepper ---------- */
let lastSquare = -1,
  foundAt = 0;
E.on('found', square => {
  lastSquare = square;
  foundAt = performance.now();
});
E.on('start', () => {
  lastSquare = -1;
});
function lastCell() {
  const n = E.G?.n;
  return n && lastSquare >= 0 && $('#cells').children[Math.floor(lastSquare / n)]?.children[lastSquare % n];
}
/** Does this poster come out of a board that was just solved? */
export const isWinMoment = (next, before) =>
  next.id === 'end' && before.id === 'play' && !!E.G?.won && !E.R && !!lastCell();

/* ---------- from its start to its end ---------- */
let running = null;
/** The screen that is just opening, or null. */
export const opening = () => running?.screen || null;
/** Whatever is still moving lies at its end. */
export const finishMoment = () => running?.finish();

const ENDS = [
  [window, 'keydown'],
  [window, 'resize'],
  [document, 'visibilitychange'],
];
/**
 * The poster stands in its place from the first moment, and only looks as if it came out of her square.
 * @param {HTMLElement} screen
 * @returns {Animation} of nothing: it ends when everything rests
 */
export function openMoment(screen) {
  finishMoment();
  const life = new Animation(new KeyframeEffect(null, null, 1e5)),
    openedAt = performance.now(),
    wasTapped = openedAt - foundAt < POSTER_MADE - 30; // somebody tapped on the board already
  let moving = { animations: [], clear() {} };
  life.pause();
  const mine = { screen, finish },
    tap = event => finishByTap(event, screen, openedAt),
    start = setTimeout(
      () => {
        if (running === mine) moving = posterComes(screen);
      },
      clamp(SQUARE_OPENS - openedAt + foundAt, 16, 90),
    );
  running = mine;
  function finish() {
    if (running !== mine) return;
    running = null;
    clearTimeout(start);
    removeEventListener('pointerdown', tap, true);
    for (const [target, type] of ENDS) target.removeEventListener(type, finish);
    screen.style.opacity = '';
    moving.clear();
    moving.animations.forEach(animation => animation.cancel());
    life.cancel();
    screen.classList.add('rest');
    const pep = screen.querySelector('.pep');
    if (currentScreen === screen && moves.on && pep) rig.mount(pep);
  }
  addEventListener('pointerdown', tap, true);
  for (const [target, type] of ENDS) target.addEventListener(type, finish);
  if (wasTapped) queueMicrotask(finish);
  else screen.style.opacity = 0;
  return life;
}
/** The tap that ends it does only that, unless it is on a button that can already be seen. */
function finishByTap(event, screen, openedAt) {
  if (event.button || !event.isPrimary) return;
  finishMoment();
  const under = document.elementFromPoint(event.clientX, event.clientY)?.closest('button'),
    isSeen = performance.now() - openedAt > 270 && under && screen.contains(under) && !under.matches('.poster'),
    button = isSeen ? under : null;
  if (!button) event.stopPropagation();
  const stopListening = () => {
      removeEventListener('click', onClick, true);
      removeEventListener('pointerdown', stopListening, true);
    },
    onClick = click => {
      stopListening();
      if (button?.contains(click.target)) return;
      click.stopPropagation();
      click.preventDefault();
      button?.click();
    };
  addEventListener('click', onClick, true);
  setTimeout(() => addEventListener('pointerdown', stopListening, true));
}

/* ---------- what moves ---------- */
/** What opens. Always there, between the board and the poster: a new thing among the screens has every one of them styled anew. */
const door = Object.assign(document.createElement('i'), { className: 'door' });
app.append(door);

/** Where her face is on the poster, in her own box, and how wide she is to the eye. */
function faceOf(cat) {
  const pep = cat.querySelector('.pep');
  return pep
    ? {
        x: pep.offsetLeft + pep.offsetWidth * 0.496,
        y: pep.offsetTop + pep.offsetHeight * 0.385,
        width: pep.offsetWidth * 0.6,
      }
    : { x: cat.offsetWidth * 0.447, y: cat.offsetHeight * 0.36, width: cat.offsetWidth };
}
/** Something that looks like another box, and where it is: as a transform around its own corner. */
const asBox = (box, like) =>
  `translate(${(like.x - box.x).toFixed(1)}px,${(like.y - box.y).toFixed(1)}px) scale(${(like.w / box.w).toFixed(4)},${(like.h / box.h).toFixed(4)})`;

/** The things on the poster that move. */
const piecesOf = screen => {
  const inside = screen.querySelector('.in'),
    poster = screen.querySelector('.poster');
  return {
    poster,
    cat: poster.querySelector('.cat'),
    time: poster.querySelector('.fit'),
    slab: screen.querySelector(':scope>.slab'),
    buttons: screen.querySelector(':scope>.acts'),
    rows: $$('.treats', inside),
    tags: $$('.extras>*', inside),
  };
};
/** Where everything is. All of it is asked before the first thing is changed. */
function measure(screen, { poster, cat, time, slab, rows }) {
  const square = boxOf(lastCell()),
    corner = boxOf(screen),
    posterBox = boxOf(poster),
    catBox = cat && boxOf(cat),
    face = cat && faceOf(cat),
    timeBox = time?.clientWidth ? boxOf(time) : null,
    isField = app.classList.contains('field') && wideWindow.matches,
    clockBox = /^\d+:\d\d/.test(time?.textContent) && timeBox && $('#time').clientWidth ? boxOf($('#time')) : null,
    // beside the board it would come from behind the words
    isClockNear = clockBox && (isField || clockBox.x + clockBox.w <= posterBox.x + posterBox.w + 1),
    slabBox = boxOf(slab),
    isBeside = landscape.matches,
    highest = Math.min(slabBox.y, ...rows.map(row => boxOf(row).y)),
    { backgroundColor, backgroundImage } = getComputedStyle(poster);
  return {
    square,
    door: isField ? { x: 0, y: 0, w: app.clientWidth, h: app.clientHeight } : posterBox,
    look: { backgroundColor, backgroundImage },
    catBox,
    face,
    timeBox,
    clockBox: isClockNear ? clockBox : null,
    // words and buttons come from beside the poster, or from under it
    wordsFrom: isBeside ? [`${slabBox.w + 8}px`, '0px'] : null,
    under: `${posterBox.h - (highest - posterBox.y) + 8}px`,
    pepper: cat
      ? { x: catBox.x + face.x - corner.x, y: catBox.y + face.y + catBox.h * 0.16 - corner.y }
      : { x: posterBox.cx - corner.x, y: posterBox.cy - corner.y },
  };
}

const doorOpens = ({ square, door: whole }) => [
  { transform: asBox(whole, square), at: 0, easing: EASE.arrive },
  { transform: 'translate(0px,0px) scale(1,1)', at: DOOR_OPEN },
];
/** From the square on the board she grows into the Pepper of the poster. */
function catComes({ square, catBox, face }) {
  const x = square.cx - catBox.x - face.x,
    y = square.cy - catBox.y - face.y;
  return [
    {
      transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${((square.w * 1.6) / face.width).toFixed(4)})`,
      at: 0,
      easing: 'cubic-bezier(.3,.8,.4,1)',
    },
    { transform: 'translate(0px,-10px) scale(1.05)', at: SHE_STANDS * 0.62, easing: 'ease-in-out' },
    { transform: 'translate(0px,0px) scale(1)', at: SHE_STANDS },
  ];
}
/** The clock over the board becomes the time on the poster. */
function timeComes({ timeBox, clockBox }) {
  const from = clockBox ? asBox(timeBox, clockBox) : 'translate(0px,-130%) scale(1,1)';
  return [
    { transform: from, opacity: 0, at: 39 },
    { transform: from, opacity: 1, at: 40, easing: EASE.land },
    { transform: 'translate(0px,0px) scale(1,1)', opacity: 1, at: TIME_LANDS },
  ];
}
/** Words and buttons are one piece: nothing moves away under a finger. */
const comeFrom = (x, y) => [
  { transform: `translate(${x},${y})`, at: 90, easing: EASE.out },
  { transform: 'translate(0px,0px)', at: 330 },
];
const TAG_COMES = [
  { transform: 'translate(-104%,0px)', opacity: 0, at: 319 },
  { transform: 'translate(-104%,0px)', opacity: 1, at: 320, easing: EASE.out },
  { transform: 'translate(0px,0px)', opacity: 1, at: 520 },
];

/** Sets everything off. Gives all that moves, and what takes away the rest of it at the end. */
function posterComes(screen) {
  const pieces = piecesOf(screen),
    { poster, cat, time, slab, buttons, rows, tags } = pieces,
    places = measure(screen, pieces),
    { door: doorBox, face } = places,
    treats = treatsFly(screen, places.pepper, SHE_STANDS + 40),
    all = Math.max(700, treats.end) + 40;
  Object.assign(door.style, places.look, {
    left: `${doorBox.x}px`,
    top: `${doorBox.y}px`,
    width: `${doorBox.w}px`,
    height: `${doorBox.h}px`,
    visibility: 'visible',
  });
  poster.style.background = 'none';
  screen.style.background = 'transparent';
  const list = [[door, doorOpens(places)]];
  if (cat) {
    cat.style.transformOrigin = `${face.x}px ${face.y}px`;
    list.push([cat, catComes(places)]);
  }
  if (places.timeBox) {
    time.style.transformOrigin = '0 0';
    list.push([time, timeComes(places)]);
  }
  for (const words of [slab, buttons])
    if (words) list.push([words, comeFrom(...(places.wordsFrom || ['0px', places.under]))]);
  for (const row of rows) list.push([row, comeFrom('0px', places.under)]);
  for (const tag of tags) list.push([tag, TAG_COMES]);
  screen.style.opacity = '';
  const animations = [...list, ...treats.moves].map(([element, frames]) => timeline(element, all, frames));
  animations.forEach(animation => animation.play());
  animations[0].onfinish = finishMoment;
  return {
    animations,
    clear() {
      door.style.visibility = '';
      poster.style.background = '';
      screen.style.background = '';
      if (cat) cat.style.transformOrigin = '';
      if (time) time.style.transformOrigin = '';
      setTimeout(treats.clear, 260); // that lays the row out, which isn't for the moment in which everything lands
    },
  };
}
