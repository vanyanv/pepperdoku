// Pepper's titles, and how a streak is counted. No page or browser in here, because the server uses the same rules.

/** Titles go by levels solved perfectly, so they can only go up. pose is Pepper's animation, f the colour of her patch. */
export const TITLES = [
  { at: 0, name: 'Curious Kitten', pose: 'peek', f: '#f7aecb' },
  { at: 10, name: 'Nap Spotter', pose: 'wave', f: '#7fcbed' },
  { at: 25, name: 'Nap Detective', pose: 'trophy', f: '#ab9df0' },
  { at: 50, name: 'Quilt Captain', pose: 'berries', f: '#7ed6a5' },
  { at: 100, name: 'Chief Nap Inspector', pose: 'party', f: '#f7b32f' },
];
export const titleOf = perfect => TITLES.filter(t => perfect >= t.at).at(-1);
export const nextTitle = perfect => TITLES.find(t => perfect < t.at) || null;

/**
 * The days in a row up to today, where a day that was missed counts too once it was found in the calendar, at most one in seven.
 * today and the answer's gap are day numbers. mend: how long the streak gets when the missed day `gap` is found, or 0 when that isn't possible.
 */
export function running(today, daily, late) {
  const key = d => new Date(d * 864e5).toISOString().slice(0, 10), walk = as => { let d = daily[key(today)] ? today : today - 1, days = 0, last = Infinity; for (; ; d--, days++) { if (daily[key(d)]) continue; if ((late[key(d)] || d === as) && last - d > 6) { last = d; continue; } return { days, gap: d, free: last - d > 6 }; } };
  const { days, gap, free } = walk(), more = free && !late[key(gap)] && today - gap < 8 ? walk(gap).days : 0; return { days, gap: key(gap), mend: more > days + 1 && more > 2 ? more : 0 };
}

/** The most days in a row, from days written as 2026-12-24. */
export function longest(days) {
  let run = 0, best = 0, last = NaN; for (const d of days.map(k => Date.parse(k) / 864e5).filter(Number.isFinite).sort((a, b) => a - b)) { run = d === last + 1 ? run + 1 : 1; last = d; best = Math.max(best, run); } return best;
}
