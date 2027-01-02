// What a mark sets off on the board where it lands: threads at a cross, light and crumbs around a found Pepper.
import { randomBetween } from '../lib/random.js';
import { E } from '../state/game.js';
import { isPlaying } from './board-now.js';
import { runSpare, spares } from './board-spares.js';

/** What one Pepper sets off starts together and ends together, after so many ms: every start and every end of an animation costs the page a few frames. */
export const PEPPER_TIME = 500;

const CRUMBS = 9,
  THREADS = 16,
  crumbs = () => spares('crumb', CRUMBS),
  looseThreads = () => spares('loose', THREADS),
  rings = () =>
    spares('ring', 6, element => {
      element.innerHTML = '<svg><path fill-opacity=".72"/><path fill-opacity=".34"/></svg>';
    });
/** All of them are made while the board lies still: the first cross, or the first Pepper, would have to wait for it. */
export function prepareMarkEffects() {
  rings();
  crumbs();
  looseThreads();
}

/* ---------- the rings ---------- */
const ROUND_SQUARE =
  'h.52a.16.16 0 0 1 .16.16v.52a.16.16 0 0 1-.16.16h-.52a.16.16 0 0 1-.16-.16v-.52a.16.16 0 0 1 .16-.16z'; // 1 is the size of a square
/** The shapes of the three rings around a square, each as [what she rules out, what is only near]. */
function ringShapes(square, { n, r: patchOf, st: marks }) {
  const shapes = [
      ['', ''],
      ['', ''],
      ['', ''],
    ],
    column = square % n,
    row = Math.floor(square / n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n),
      far = Math.hypot(x - column, y - row),
      ring = far < 2.3 ? 0 : far < 4.3 ? 1 : 2,
      isRuledOut = x === column || y === row || patchOf[i] === patchOf[square];
    if (i === square || marks[i] === 2 || (!isRuledOut && ring)) continue;
    shapes[ring][isRuledOut ? 0 : 1] += `M${x + 0.24} ${y + 0.08}${ROUND_SQUARE}`;
  }
  return shapes;
}
let set = 0; // two sets of three, so the rings of the Pepper before can fade in peace
/**
 * What a Pepper rules out lights up, from her outwards: three rings. They are drawn while she is still in the air; what this gives back sets them off.
 * Drawings and not canvases: a canvas that was used once is handed over again with every picture of the page, so after the first Pepper every later move took longer.
 * @returns {() => void}
 */
export function prepareRings(square, game) {
  const { n } = game,
    mine = rings().slice(set, set + 3);
  set = 3 - set;
  setTimeout(() => {
    if (!isPlaying(game) || game.st[square] !== 2) return;
    const shapes = ringShapes(square, game),
      origin = `${(((square % n) + 0.5) / n) * 100}% ${((Math.floor(square / n) + 0.5) / n) * 100}%`;
    mine.forEach((element, ring) => {
      const drawing = element.firstChild;
      drawing.setAttribute('viewBox', `0 0 ${n} ${n}`);
      drawing.children[0].setAttribute('d', shapes[ring][0]);
      drawing.children[1].setAttribute('d', shapes[ring][1]);
      element.style.transformOrigin = origin;
    });
  }, 16);
  return () => mine.forEach(lightRing);
}
function lightRing(element, ring) {
  const at = ms => (ring * 75 + ms) / PEPPER_TIME,
    small = { opacity: 0, transform: 'scale(.82)' };
  runSpare(
    element,
    [
      small,
      ...(ring ? [{ ...small, offset: at(0) }] : []),
      { opacity: 1, transform: 'scale(1)', offset: at(96) },
      { opacity: 0, transform: 'scale(1)', offset: at(320) },
      { opacity: 0, transform: 'scale(1)' },
    ],
    { duration: PEPPER_TIME },
  );
}

/* ---------- crumbs and threads ---------- */
/** Crumbs of light where she lands. */
export function throwCrumbs(square, n) {
  const x = (square % n) * 500, // a crumb is a fifth of a square, and its own size is 100%
    y = Math.floor(square / n) * 500 + 150;
  crumbs().forEach((element, i) => {
    const angle = ((i + randomBetween(-0.3, 0.3)) / CRUMBS) * 6.283,
      far = 575 * randomBetween(0.6, 1.1),
      size = randomBetween(0.7, 1.25),
      turn = randomBetween(-280, 280),
      at = (part, scale, rotation) =>
        `translate(${x + Math.cos(angle) * far * part}%,${y + Math.sin(angle) * far * part}%) scale(${scale}) rotate(${rotation}deg)`;
    runSpare(
      element,
      [
        { transform: at(0, 0.1, 0), opacity: 1 },
        { transform: at(0.6, size, turn * 0.3), opacity: 1, offset: 0.21 },
        { transform: at(0.95, size, turn * 0.7), opacity: 1, offset: 0.55 },
        { transform: at(1, 0.05, turn), opacity: 1, offset: 0.84 },
        { transform: at(1, 0.01, turn), opacity: 0 },
      ],
      { duration: PEPPER_TIME, easing: 'linear' },
    );
  });
}
let nextThread = 0;
/** Loose threads where stitches go in. A finger that slides over the whole board costs no drawing. They end together, and with the mark that lands. */
export function loosenThreads(squares) {
  const { n } = E.G,
    duration = squares.length > 2 ? 460 : 260;
  squares.slice(-THREADS).forEach((square, i) => {
    const place = `translate(${(square % n) * 100}%,${Math.floor(square / n) * 100}%)`,
      small = `${place} scale(.62)`,
      large = `${place} scale(1.12)`,
      at = ms => (i * 14 + ms) / duration,
      waiting = [
        { transform: small, opacity: 0 },
        { transform: small, opacity: 0, offset: at(0) },
      ];
    runSpare(
      looseThreads()[nextThread++ % THREADS],
      [
        ...(i ? waiting : []),
        { transform: small, opacity: 1, offset: at(0), easing: 'ease-out' },
        { transform: `${place} scale(1.05)`, opacity: 0.4, offset: at(110) },
        { transform: large, opacity: 0, offset: at(230) },
        { transform: large, opacity: 0 },
      ],
      { duration },
    );
  });
}
