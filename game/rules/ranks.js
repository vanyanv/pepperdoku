// Pepper's titles, and how a streak is counted. No page or browser in here, because the server uses the same rules.
import { DAY_MS, utcDay } from '../lib/dates.js';

import { DAY_MS, utcDay } from '../lib/dates.js';
import { counted, formatNumber } from '../lib/numbers.js';

/** Titles go by perfect boards, levels and dailies, so they can only go up. pose is Pepper's animation, f the colour of her patch. */
export const TITLES = [
  { at: 0, name: 'Curious Kitten', pose: 'peek', f: '#f7aecb' },
  { at: 10, name: 'Nap Spotter', pose: 'wave', f: '#7fcbed' },
  { at: 25, name: 'Nap Detective', pose: 'trophy', f: '#ab9df0' },
  { at: 50, name: 'Quilt Captain', pose: 'berries', f: '#7ed6a5' },
  { at: 100, name: 'Chief Nap Inspector', pose: 'party', f: '#f7b32f' },
];
/** The title somebody with this many perfect boards has. */
export const titleOf = perfect => TITLES.filter(t => perfect >= t.at).at(-1);
/** The one after it, or null for the last. */
export const nextTitle = perfect => TITLES.find(t => perfect < t.at) || null;

/**
 * The days in a row up to today, where a day that was missed counts too once it was found in the calendar, at most one in seven.
 * today and the answer's gap are day numbers. mend: how long the streak gets when the missed day `gap` is found, or 0 when that isn't possible.
 */
export function running(today, daily, late) {
  const key = d => utcDay(d * DAY_MS),
    walk = as => {
      let d = daily[key(today)] ? today : today - 1,
        days = 0,
        last = Infinity;
      for (; ; d--, days++) {
        if (daily[key(d)]) continue;
        if ((late[key(d)] || d === as) && last - d > 6) {
          last = d;
          continue;
        }
        return { days, gap: d, free: last - d > 6 };
      }
    };
  const { days, gap, free } = walk(),
    more = free && !late[key(gap)] && today - gap < 8 ? walk(gap).days : 0;
  return { days, gap: key(gap), mend: more > days + 1 && more > 2 ? more : 0 };
}

/** 1st, 2nd, 3rd: a place in words. */
export const nth = n =>
  `${formatNumber(n)}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;

/** Sorts the lists for a week and for all time. Who has the same shares the place. */
export const byPoints = (a, b) => b.points - a.points;
/** Where somebody stands among these others: { at, up, down, even }. up is the one to catch, down the first one behind, even somebody on the same place. */
export function chase(me, others) {
  const list = others.filter(r => r.points).sort(byPoints),
    up = list.filter(r => byPoints(r, me) < 0);
  return {
    at: up.length + 1,
    up: up.at(-1) || null,
    even: list.find(r => !byPoints(r, me)) || null,
    down: list.find(r => byPoints(r, me) > 0) || null,
  };
}
/** How far two are apart. */
export const apart = (a, b) => counted(Math.abs(a.points - b.points), 'point');

/** The most days in a row, from days written as 2026-12-24. */
export function longest(days) {
  let run = 0,
    best = 0,
    last = NaN;
  for (const d of days
    .map(k => Date.parse(k) / DAY_MS)
    .filter(Number.isFinite)
    .sort((a, b) => a - b)) {
    run = d === last + 1 ? run + 1 : 1;
    last = d;
    best = Math.max(best, run);
  }
  return best;
}
