// Is this a run that somebody can have played? Pure checks on the moves of a daily or a level, no database.
// A log is a list of moves: [milliseconds since the start, 'p', square] for a guess, [milliseconds, 'h'] for a hint, [milliseconds, 'f'] for Find Pepper.
import { MINUTE_MS } from '../../../game/lib/dates.js';
import { relativeSpread } from '../../../game/lib/math.js';
import { answerColumn } from '../../../game/rules/board-logic.js';
import { MOVES_MOST } from '../../../game/rules/limits.js';
import { penalty } from '../../../game/rules/points.js';
import { Refuse, badRun } from '../lib/errors.js';

/** So much later than the server's own clock a move may say it was made. */
export const CLOCK_SLACK = 4000;
/** Nobody solves a daily faster than this, in milliseconds for each row. */
export const FASTEST_ROW = 800;
/** A day is open from the first place on Earth where it begins to the last where it ends, in days by the server's clock. */
export const OPENS = -14 / 24,
  CLOSES = 1.5;
/** Time away from a daily counts, up to this. */
const AWAY = 5 * MINUTE_MS;
export const countedAway = ms => Math.round(Math.max(0, Math.min(AWAY, ms)));
/** So much more than the server saw a row of levels may have taken. */
export const LAG = 5000;

/** Replay a run. Returns { misses, hints, finds, total } or throws Refuse. */
export function judge(sol, ms, log, wall, floor = 500, day = '') {
  const n = sol.length;
  if (!Number.isInteger(ms) || !Array.isArray(log) || log.length > MOVES_MOST) throw badRun();
  if (ms < floor * n) throw new Refuse('too fast');
  if (ms > wall + CLOCK_SLACK) throw new Refuse('clock');
  let last = 0,
    first = 0,
    misses = 0,
    hints = 0,
    finds = 0;
  const found = new Set();
  for (const e of log) {
    if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] < last || e[0] > ms + 50) throw badRun();
    last = e[0];
    if (e[1] === 'h') hints++;
    else if (e[1] === 'f') finds++;
    else if (e[1] === 'p' && Number.isInteger(e[2]) && e[2] >= 0 && e[2] < n * n) {
      const row = Math.floor(e[2] / n);
      if (answerColumn(sol, row) === e[2] % n) {
        if (!found.size) first = e[0];
        found.add(row);
      } else misses++;
    } else throw badRun();
  }
  if (found.size !== n) throw new Refuse('not solved');
  if (ms - last > 2000 || last - first < 100 * (n - 1)) throw badRun(); // the clock stops on the last Pepper, and nobody finds them all at once
  return { n, misses, hints, finds, total: ms + penalty(day, { misses, hints, finds }) };
}

/** Can all these levels have been played by one person, one after another? Each: { from: when it was opened, ms: how long it took }. Whatever was opened since a moment has to fit between then and now. */
export function fits(list, now) {
  let sum = 0;
  for (const { from, ms } of [...list].sort((a, b) => b.from - a.from)) {
    sum += ms;
    if (sum > now - from + LAG) return false;
  }
  return true;
}
export const isMove = e =>
  Array.isArray(e) &&
  Number.isInteger(e[0]) &&
  e[0] >= 0 &&
  ((e.length === 2 && (e[1] === 'h' || e[1] === 'f')) ||
    (e.length === 3 && e[1] === 'p' && Number.isInteger(e[2]) && e[2] >= 0 && e[2] < 100));
export const isSameMove = (a, b) => a[0] === b[0] && a[1] === b[1] && (a[2] ?? null) === (b[2] ?? null); // a hint has no square, and the database keeps that as null
/** Does a run look like a person's? Returns why not, or null. Odd runs are kept, but only their player sees them. `seen`: how many moves came in before the finish. */
export function oddity({ sol, ms, log, total, seen, others = [] }) {
  const n = sol.length,
    at = new Map();
  for (const [t, k, c] of log)
    if (k === 'p' && answerColumn(sol, Math.floor(c / n)) === c % n && !at.has(c)) at.set(c, t);
  if (seen < log.length / 2) return 'unseen';
  if (ms < 1000 * n) return 'fast';
  const T = [...at.values()],
    gaps = T.slice(1).map((t, i) => t - T[i]);
  if (n > 5 && relativeSpread(gaps) < 0.1) return 'even'; // people speed up and slow down, scripts tick
  if (others.length > 9 && ms < 2500 * n && total < 0.35 * [...others].sort((a, b) => a - b)[others.length >> 1])
    return 'ahead';
  return null;
}
/** The finds of a solved board, in the order they were made: [[ms, row, column], ...]. After a lost try the board starts over, so the last time a Pepper was found counts. */
export function wayOf(sol, log) {
  const n = sol.length,
    at = new Map();
  for (const [t, k, c] of log)
    if (k === 'p') {
      const y = Math.floor(c / n),
        x = c % n;
      if (answerColumn(sol, y) === x) {
        at.delete(y);
        at.set(y, [t, y, x]);
      }
    }
  return [...at.values()];
}
/** Straight down, up or across, one line after another: how a list of answers is read, and hardly ever how a board is solved. */
