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

/** The most days in a row, from days written as 2026-12-24. */
export function longest(days) {
  let run = 0, best = 0, last = NaN; for (const d of days.map(k => Date.parse(k) / 864e5).filter(Number.isFinite).sort((a, b) => a - b)) { run = d === last + 1 ? run + 1 : 1; last = d; best = Math.max(best, run); } return best;
}
