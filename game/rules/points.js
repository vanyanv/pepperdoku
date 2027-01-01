// What a board is worth, and what a wrong guess, a hint or the 8-ball costs. The game and the server both count with this file.
import { isBig, isHard } from '../data/hard-levels.js';

/**
 * The further a level is, the more it pays, because everybody walks the same road and nobody can pick an easy one. [the first level that pays this, counted from 0, and how much]
 * A hard level pays double, a Big quilt three times as much, and every daily the same. The database counts with points_of() in schema.sql; lists.test.mjs checks that both agree.
 */
export const STEPS = [
  [0, 10],
  [20, 20],
  [100, 40],
  [1000, 60],
];
/** What every daily is worth. */
export const DAILY = 40;
/** What a level is worth, by its place, counted from 0. */
export const worth = i => STEPS.findLast(([from]) => i >= from)[1] * (isHard(i) ? 2 : isBig(i) ? 3 : 1);
/** What is left of it: all without a slip, half with one wrong guess or one hint, and nothing after that or with Find Pepper. */
export const left = (most, { misses, hints, finds }) =>
  finds || misses + hints > 1 ? 0 : misses + hints ? most / 2 : most;
/** The points of a finished level. result: { misses, hints, finds }. */
export const levelPoints = (i, result) => left(worth(i), result);
/** The points of a finished daily. */
export const dayPoints = result => left(DAILY, result);

/** From this day on, help and wrong guesses in the daily cost HINT and FIND. By day, so everybody on one day's board pays the same. */
export const DEAR = '2026-12-26';
/** What each of them cost before that day, in milliseconds. */
export const SLIP = 20000;
/** What a hint or a wrong guess adds to the time of the daily since then, in milliseconds. */
export const HINT = 120000;
/** And what Find Pepper adds. */
export const FIND = 240000;
/** What a daily adds to its time, in milliseconds. */
export const penalty = (day, { misses, hints, finds }) =>
  day >= DEAR ? HINT * (misses + hints) + FIND * finds : SLIP * (misses + hints + finds);
/** The time of a finished daily as it is shown: with what was added. A day from before 2.23.2 doesn't know about its wrong guesses, only about its help. */
export const dayTime = (day, d) =>
  d.ms + (d.added ?? penalty(day, { misses: 0, hints: d.hints || 0, finds: d.finds || 0 }));

/** The clock of the whole game: 1:42, and 1:04:03 from an hour on. */
export const clock = ms => {
  const seconds = Math.floor(ms / 1000),
    minutes = (seconds / 60) | 0,
    two = n => String(n % 60).padStart(2, '0');
  return minutes > 59 ? `${(minutes / 60) | 0}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
};
/** How many wrong guesses a finished daily had. Kept since 2.24; before that its time or its stars tell, as far as they can. */
export const daySlips = (day, { misses, added, stars = 3, hints = 0, finds = 0 }) =>
  misses ??
  Math.max(
    hints || finds ? 0 : 3 - stars,
    day >= DEAR && added ? Math.round((added - HINT * hints - FIND * finds) / HINT) : 0,
  );
/** The first try of a daily, which is the one that counts: { time, perfect, misses, hints, finds }. */
export const dayRun = (day, d) => ({
  time: dayTime(day, d),
  perfect: d.stars > 2,
  misses: daySlips(day, d),
  hints: d.hints || 0,
  finds: d.finds || 0,
});
/** How a board went, after its time: ", perfect paws" or " with 1 slip and 2 hints". */
export const went = ({ perfect, misses, hints, finds }) => {
  if (perfect) return ', perfect paws';
  const parts = [
    [misses, 'mistake'],
    [hints, 'hint'],
    [finds, 'find'],
  ]
    .filter(([n]) => n > 0)
    .map(([n, word]) => `${n} ${word}${n === 1 ? '' : 's'}`);
  if (!parts.length) return '';
  const before = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ` : '';
  return ` with ${before}${parts.at(-1)}`;
};
