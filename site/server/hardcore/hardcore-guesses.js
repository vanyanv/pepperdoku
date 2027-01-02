// Which guesses of a Hardcore run can be true. No database.
import { answerColumn } from '../../../game/rules/board-logic.js';
import { badRun } from '../lib/errors.js';

/** load: milliseconds before the clock starts, for the way to the phone. late: how much later than it says a guess may arrive. pepper: nobody finds one faster than this. runs, asks: a day. */
export const HARD = { load: 700, late: 4000, pepper: 300, runs: 150, asks: 6000 };

/**
 * The new ones among the guesses a page sends. run: as it is in the table. from: how many of its guesses the page knew of. moves: each [milliseconds since the start, square]. t: now.
 * Returns { add, slip }: each as [ms, square, right?, ms that counts], and whether the last one was wrong, which ends the run.
 */
export function readGuesses(run, from, moves, t) {
  const { n, s } = run.board,
    had = run.trail;
  if (!Number.isInteger(from) || from < 0 || from > had.length || !Array.isArray(moves) || moves.length > 2 * n)
    throw badRun();
  const add = [];
  let last = had.at(-1),
    slip = false;
  for (const [k, m] of moves.entries()) {
    const late = k < had.length - from;
    if (late && had.some(h => h[1] === m?.[1])) continue; // known already. Anything else among those comes from a second device, and counts like any guess
    if (!Array.isArray(m) || !Number.isInteger(m[0]) || !Number.isInteger(m[1]) || m[1] < 0 || m[1] >= n * n || slip)
      throw badRun();
    const ms = late && last ? Math.max(m[0], last[0]) : m[0],
      i = m[1],
      hit = answerColumn(s, (i / n) | 0) === i % n;
    if (ms < (last ? last[0] : 0) || ms > t - run.start + 500 || (hit && [...had, ...add].some(h => h[1] === i)))
      throw badRun();
    add.push((last = [ms, i, hit, Math.max(ms, t - run.start - HARD.late)]));
    slip = !hit;
  }
  return { add, slip };
}
