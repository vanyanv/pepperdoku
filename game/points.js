// What a solve is worth, and what a wrong guess, a hint or the 8-ball costs. The game and the server both count with this file.
import { isBig, isHard } from './hard.js';

/** A clean solve pays by the size of its board: 30 up to 6 by 6, 50 for 8 by 8, 80 for 11 by 11. */
export const worth = n => Math.max(30, 10 * (n - 3));

/** What wrong guesses leave: the first one takes a fifth, because one slip happens to everybody, and every one after that halves what is left. */
const slips = misses => misses ? .8 * .5 ** (misses - 1) : 1;
/** Points for a level. Every hint halves what is left, the 8-ball leaves a quarter, and nobody goes below a tenth. */
export const levelPoints = (n, { misses, hints, finds }) => Math.round(worth(n) * Math.max(.1, slips(misses) * .5 ** hints * .25 ** finds));

/** From 1.16.0 to 2.5: the first wrong guess halved the points, too. */
const strict = (n, { misses, hints, finds }) => Math.round(worth(n) * Math.max(.1, .5 ** (misses + hints) * .25 ** finds));

/** Levels finished before 1.16.0, when points went by the level's number and help cost no more than a wrong guess. They may have waited on a phone ever since, and keep what the player was shown. */
export const oldPoints = (i, { misses, hints, finds }) => { const s = misses + hints + finds; return Math.round((30 + Math.floor(i / 50)) * (s ? s > 1 ? s > 5 ? .1 : .5 : .75 : 1)); };
export const RULE = 3; // goes along with every level solved under the new prices
export const pointsBy = (rule, i, n, r) => rule === RULE ? levelPoints(n, r) : rule === 2 ? strict(n, r) : oldPoints(i, r);

/**
 * Gold paws, which decide the lists: the further a level is, the more it pays, because everybody walks the same road and nobody can pick an easy one. [the first level that pays this, counted from 0, and how much]
 * A hard level pays double, a Big quilt three times as much, and every daily the same. The database counts with paws_of() in schema.sql; lists.test.mjs checks that both agree.
 */
export const STEPS = [[0, 1], [20, 2], [100, 4], [1000, 6]], DAILY_PAWS = 4;
export const mostPaws = i => STEPS.findLast(([from]) => i >= from)[1] * (isHard(i) ? 2 : isBig(i) ? 3 : 1);
/** What is left of them: all without a slip, half (rounded down) with one wrong guess or one hint, and nothing after that or with Find Pepper. */
export const pawsLeft = (most, { misses, hints, finds }) => finds || misses + hints > 1 ? 0 : misses + hints ? most >> 1 : most;

/** What a daily pays, by its time with everything that was added: from 50 to 100. */
export const dayPoints = total => 50 + Math.max(0, 50 - Math.floor(total / 6000));

/** What the daily adds to the time, in milliseconds. Help and guesses cost more from DEAR on, so everybody on one day's board pays the same. */
export const DEAR = '2026-12-26', SLIP = 20000, HINT = 120000, FIND = 240000;
export const penalty = (day, { misses, hints, finds }) => day >= DEAR ? HINT * (misses + hints) + FIND * finds : SLIP * (misses + hints + finds);
