// What a solve is worth, and what a wrong guess, a hint or the 8-ball costs. The game and the server both count with this file.

/** A clean solve pays by the size of its board: 30 up to 6 by 6, 50 for 8 by 8, 80 for 11 by 11. */
export const worth = n => Math.max(30, 10 * (n - 3));

/** Points for a level. Every hint and every wrong guess halves what is left, so guessing is no cheaper than asking. The 8-ball leaves a quarter, and nobody goes below a tenth. */
export const levelPoints = (n, { misses, hints, finds }) => Math.round(worth(n) * Math.max(.1, .5 ** (misses + hints) * .25 ** finds));

/** Levels finished before 1.16.0, when points went by the level's number and help cost no more than a wrong guess. They may have waited on a phone ever since, and keep what the player was shown. */
export const oldPoints = (i, { misses, hints, finds }) => { const s = misses + hints + finds; return Math.round((30 + Math.floor(i / 50)) * (s ? s > 1 ? s > 5 ? .1 : .5 : .75 : 1)); };
export const RULE = 2; // goes along with every level solved under the new prices
export const pointsBy = (rule, i, n, r) => rule === RULE ? levelPoints(n, r) : oldPoints(i, r);

/** The week's score: the best WEEK_BEST levels first solved in it, and every daily. Playing well beats playing a lot. */
export const WEEK_BEST = 40;

/** What the daily adds to the time, in milliseconds. Help and guesses cost more from DEAR on, so everybody on one day's board pays the same. */
export const DEAR = '2026-12-26', SLIP = 20000, HINT = 120000, FIND = 240000;
export const penalty = (day, { misses, hints, finds }) => day >= DEAR ? HINT * (misses + hints) + FIND * finds : SLIP * (misses + hints + finds);
