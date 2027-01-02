// A poster after a board that doesn't come out of a square (win-moment.js has that one): it arrives all at once, and the treats fill their row.
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { rig } from './living-pepper.js';
import { boxOf } from './places.js';
import { BOUNCY, SOFT, timeline } from './springs.js';
import { treatsFly } from './treats-motion.js';
import { opening } from './win-moment.js';

const ARRIVES = 720, // ms
  TREATS_LEAVE = 460;

/** From one place to another, for timeline(). */
const comes = (from, duration, at) => [
  { translate: from, at, easing: SOFT },
  { translate: '0 0', at: at + duration },
];
const CAT_COMES = [
    { translate: '0 75%', scale: '.86 1.22', at: 60, easing: 'cubic-bezier(.2,.8,.4,1)' },
    { translate: '0 -7%', scale: '.95 1.07', at: 175, easing: 'ease-in-out' },
    { translate: '0 1%', scale: '1.05 .94', at: 300, easing: 'ease-in-out' },
    { translate: '0 0', scale: '1 1', at: 620 },
  ],
  WORD_COMES = [
    { translate: '0 -120%', scale: '.9 1.3', at: 40, easing: BOUNCY },
    { translate: '0 0', scale: '1 1', at: 560 },
  ];
/** Everything that moves on this poster, standing at its first frame. */
function prepare(screen) {
  screen.classList.remove('slam', 'rest');
  const list = [
    ['.cat', CAT_COMES],
    ['.fit', WORD_COMES],
    ['.slab b', comes('0 110%', 360, 110)],
    ['.treats', comes('0 200%', 380, 150)],
  ];
  return list
    .map(([selector, frames]) => [screen.querySelector(selector), frames])
    .filter(([element]) => element)
    .map(([element, frames]) => timeline(element, ARRIVES, frames));
}

let finishLast = null; // puts a poster that is still arriving at rest: the true time, every treat in its slot
/** The poster is there: it arrives by itself, until everything rests or somebody taps. ui.moves.ended. */
export function posterArrives(screen) {
  if (opening() === screen || !moves.on) return;
  finishLast?.();
  const corner = boxOf(screen),
    her = boxOf(screen.querySelector('.cat') || screen.querySelector('.poster')),
    // it asks where things lie before anything is moved
    treats = treatsFly(screen, { x: her.cx - corner.x, y: her.cy - corner.y }, TREATS_LEAVE),
    arriving = prepare(screen),
    flying = treats.moves.map(([element, frames]) => timeline(element, treats.end + 40, frames)),
    all = [...arriving, ...flying],
    latest = setTimeout(finish, Math.max(ARRIVES, treats.end) + 500),
    ends = [
      [screen, 'pointerdown'],
      [screen, 'click', true],
      [window, 'resize'],
      [document, 'visibilitychange'],
    ];
  /** The end, whatever brings it: time, a tap, a key, another screen, a turned phone, or the game going to the background. */
  function finish() {
    if (finishLast !== finish) return;
    finishLast = null;
    clearTimeout(latest);
    for (const [target, type, capture] of ends) target.removeEventListener(type, finish, capture);
    all.forEach(animation => animation.cancel());
    setTimeout(treats.clear, 260);
    screen.classList.add('rest');
    const pep = currentScreen === screen && screen.querySelector('.pep');
    if (pep) rig.mount(pep);
  }
  finishLast = finish;
  for (const [target, type, capture] of ends) target.addEventListener(type, finish, capture);
  all.forEach(animation => animation.play());
  const last = (treats.end > ARRIVES ? flying : arriving)[0];
  last.onfinish = finish;
}
