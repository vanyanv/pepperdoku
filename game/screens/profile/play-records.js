// The player's own records, worked out from the saved game.
import { dayTime } from '../../rules/points.js';
import { E } from '../../state/game.js';

/** The boards of levels 1 to 49: their best times are older than the list of quickest times. Never changes, whatever becomes of the levels. */
const FIRST_LEVEL_SIZES = '5556666666777777777777777777777788878888788887888';
const SMALLEST = 5,
  LARGEST = 12;

/** What a board of each size is called, from 5 by 5 on. */
export const BEDS = [
  'The shoebox',
  'The slipper',
  'The cushion',
  'The laundry basket',
  'The armchair',
  'The sofa',
  'The double bed',
  'The king-size bed',
];
export const bedOf = size => BEDS[size - SMALLEST];
export const sizeOfBed = index => index + SMALLEST;

/** The quickest find of every size: { 8: milliseconds }. */
export function quickestBySize() {
  const { fast, best } = E.S,
    quickest = {};
  function add(size, ms) {
    if (size >= SMALLEST && size <= LARGEST && Number.isFinite(ms) && ms > 0)
      quickest[size] = Math.min(ms, quickest[size] ?? Infinity);
  }
  for (const size in fast) add(Number(size), fast[size]);
  [...FIRST_LEVEL_SIZES].forEach((size, level) => {
    if (!(size in fast)) add(Number(size), best[level]);
  });
  return quickest;
}
/** The size to be proud of: 8 by 8, the usual one, or else the largest. undefined when there is none yet. */
export const proudestSize = quickest =>
  quickest[8]
    ? 8
    : Object.keys(quickest)
        .map(Number)
        .sort((a, b) => b - a)[0];

/** The most levels in a row without a mistake or help: { count, from, to }, where from and to are levels as players count them. */
export function longestPerfectRun() {
  let count = 0,
    longest = { count: 0 };
  for (let level = 0; level < E.S.lvl; level++) {
    count = E.S.stars[level] >= 3 ? count + 1 : 0;
    if (count > longest.count) longest = { count, from: level - count + 2, to: level + 1 };
  }
  return longest;
}

/** The quickest daily of these [day, saved daily], as { day, ms }, or null. */
export const quickestDaily = (dailies = Object.entries(E.S.daily)) =>
  dailies
    .filter(([, daily]) => Number.isFinite(daily?.ms) && daily.ms > 0)
    .map(([day, daily]) => ({ day, ms: dayTime(day, daily) }))
    .reduce((first, next) => (!first || next.ms < first.ms ? next : first), null);
