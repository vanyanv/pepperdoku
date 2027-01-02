// Treats go from Pepper into their places in the row, one after the other, and a full row lights up. On every poster after a board.
import { $$ } from '../lib/dom.js';
import { easeInOut } from '../lib/math.js';
import { EASE } from './easings.js';
import { boxOf } from './places.js';

// ms
const FLIGHT = 360,
  LANDS = 200,
  LIGHTS_UP = 320,
  MOST_BETWEEN = 90,
  ALL_LEAVE_WITHIN = 450,
  /** from one place to the next, when a hop runs through the full row */
  HOP_STEP = 14,
  HOP = 190;

/** The way of one treat: a high arc that it starts large and ends small. */
const wayBetween = (from, to) => part => {
  const gone = easeInOut(part),
    up = 150 * Math.sin(Math.PI * part) * (1 - part),
    x = from.x + (to.x - from.x) * gone,
    y = from.y + (to.y - from.y) * gone - up;
  return `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.sin(part * 6) * 22).toFixed(1)}deg) scale(${(1.9 - 0.9 * gone).toFixed(2)})`;
};
function flightFrames(from, to, leaves) {
  const way = wayBetween(from, to),
    lands = leaves + FLIGHT;
  return [
    { transform: way(0), opacity: 0, at: leaves - 1 },
    ...[0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(part => ({
      transform: way(part),
      opacity: 1,
      at: leaves + part * FLIGHT,
    })),
    { transform: way(1), opacity: 0, at: lands + 1 },
  ];
}
/** Unseen until `at`, then it springs from one look to its own. */
const appear = (transform, at, duration) => [
  { transform, opacity: 0, at: at - 1 },
  { transform, opacity: 1, at, easing: EASE.land },
  { transform: 'none', opacity: 1, at: at + duration },
];
const hopFrames = at => [
  { transform: 'none', at, easing: EASE.out },
  { transform: 'translateY(-28%)', at: at + 80, easing: EASE.fall },
  { transform: 'none', at: at + HOP },
];

/**
 * Makes what is needed, and moves nothing yet: the frames are for timeline() of springs.js.
 * @param {HTMLElement} screen
 * @param {{ x: number, y: number }} from   Pepper's middle, seen from the corner of the screen
 * @param {number} start                    when the first one leaves
 * @returns {{ moves: [Element, object[]][], end: number, clear: () => void }} end: when the last of it rests. At rest none of it can be seen, so clear() has time
 */
export function treatsFly(screen, from, start) {
  const row = screen.querySelector('.treats'),
    fresh = row ? $$('.cell.new', row) : [];
  if (!fresh.length) return { moves: [], end: 0, clear() {} };
  const gap = Math.min(MOST_BETWEEN, ALL_LEAVE_WITHIN / fresh.length),
    corner = boxOf(screen),
    places = fresh.map(boxOf).map(({ cx, cy }) => ({ x: cx - corner.x, y: cy - corner.y })),
    layer = Object.assign(document.createElement('div'), { className: 'fishes', inert: true }),
    landed = [],
    moves = [];
  row.classList.add('due');
  fresh.forEach((cell, i) => {
    const mark = cell.appendChild(document.createElement('b')),
      treat = layer.appendChild(document.createElement('i')),
      leaves = start + i * gap;
    landed.push(mark);
    moves.push([treat, flightFrames(from, places[i], leaves)], [mark, appear('scale(1,2)', leaves + FLIGHT, LANDS)]);
  });
  let end = start + (fresh.length - 1) * gap + FLIGHT + LANDS;
  screen.append(layer);
  const full = fullRowLightsUp(row, end - LANDS + 60);
  if (full) {
    moves.push(...full.moves);
    end = full.end;
  }
  return {
    moves,
    end,
    clear() {
      row.classList.remove('due');
      layer.remove();
      landed.forEach(mark => mark.remove());
    },
  };
}
/** One hop runs through the row, and the words are lit. Null when the row isn't full yet. */
function fullRowLightsUp(row, at) {
  const cells = $$('.cell', row);
  if (!row.matches('.ready') || !cells.every(cell => cell.matches('.on'))) return null;
  return {
    moves: [
      ...cells.map((cell, i) => [cell, hopFrames(at + i * HOP_STEP)]),
      ...$$('small,[data-open]', row).map(words => [words, appear('scale(.6)', at, LIGHTS_UP)]),
    ],
    end: at + Math.max(LIGHTS_UP, cells.length * HOP_STEP + HOP),
  };
}
