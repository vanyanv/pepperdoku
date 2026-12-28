// What a board is worth, and what a wrong guess, a hint or the 8-ball costs. The game and the server both count with this file.
import { isBig, isHard } from './hard.js';

/**
 * The further a level is, the more it pays, because everybody walks the same road and nobody can pick an easy one. [the first level that pays this, counted from 0, and how much]
 * A hard level pays double, a Big quilt three times as much, and every daily the same. The database counts with points_of() in schema.sql; lists.test.mjs checks that both agree.
 */
export const STEPS = [[0, 10], [20, 20], [100, 40], [1000, 60]], DAILY = 40;
export const worth = i => STEPS.findLast(([from]) => i >= from)[1] * (isHard(i) ? 2 : isBig(i) ? 3 : 1);
/** What is left of it: all without a slip, half with one wrong guess or one hint, and nothing after that or with Find Pepper. */
export const left = (most, { misses, hints, finds }) => finds || misses + hints > 1 ? 0 : misses + hints ? most / 2 : most;
export const levelPoints = (i, r) => left(worth(i), r), dayPoints = r => left(DAILY, r);

/** What the daily adds to the time, in milliseconds. Help and guesses cost more from DEAR on, so everybody on one day's board pays the same. */
export const DEAR = '2026-12-26', SLIP = 20000, HINT = 120000, FIND = 240000;
export const penalty = (day, { misses, hints, finds }) => day >= DEAR ? HINT * (misses + hints) + FIND * finds : SLIP * (misses + hints + finds);
/** The time of a finished daily as it is shown: with what was added. A day from before 2.23.2 doesn't know about its wrong guesses, only about its help. */
export const dayTime = (day, d) => d.ms + (d.added ?? penalty(day, { misses: 0, hints: d.hints || 0, finds: d.finds || 0 }));
