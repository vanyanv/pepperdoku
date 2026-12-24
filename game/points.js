// What a solve is worth, and what a wrong guess, a hint or the 8-ball costs. The game and the server both count with this file.

export const worth = i => 30 + Math.floor(i / 50);
const share = slips => slips ? slips > 1 ? slips > 5 ? .1 : .5 : .75 : 1; // six slips is two lost tries: guessing, not solving

/** Points for a level. Every hint halves what is left, the 8-ball leaves a quarter, and nobody goes below a tenth. */
export const levelPoints = (i, { misses, hints, finds }) => Math.round(worth(i) * Math.max(.1, share(misses) * .5 ** hints * .25 ** finds));

/** Levels finished before 1.14.0, when help cost no more than a wrong guess. They may have waited on a phone ever since, and keep what the player was shown. */
export const oldPoints = (i, { misses, hints, finds }) => Math.round(worth(i) * share(misses + hints + finds));
export const RULE = 2; // goes along with every level solved under the new prices
export const pointsBy = (rule, i, r) => (rule === RULE ? levelPoints : oldPoints)(i, r);

/** What the daily adds to the time, in milliseconds. Help costs more from DEAR on, so everybody on one day's board pays the same. */
export const DEAR = '2026-12-26', SLIP = 20000, HINT = 120000, FIND = 240000;
export const penalty = (day, { misses, hints, finds }) => day >= DEAR ? SLIP * misses + HINT * hints + FIND * finds : SLIP * (misses + hints + finds);
