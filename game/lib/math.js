// Small sums that are needed everywhere. Nothing about the game, no page: the server and the workers use them, too.

/** `value`, but never below `low` or above `high`. */
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** The value `part` of the way from `from` to `to`: 0 is the start, 1 the end. */
export const mix = (from, to, part) => from + (to - from) * part;

/** Runs after `to`, fast while it is far away: what `from` has become after so many seconds. speed: how eager, about 1 (lazy) to 12 (at once) */
export const follow = (from, to, speed, seconds) => mix(from, to, 1 - Math.exp(-speed * seconds));

/** A way from 0 to 1 that starts and ends slowly. `part` has to be between 0 and 1 already. */
export const easeInOut = part => part * part * (3 - 2 * part);

/** The average of a list of numbers. NaN for an empty one. */
export const average = list => list.reduce((sum, value) => sum + value, 0) / list.length;

/** How much the numbers of a list differ, next to their average: 0 when all are the same (the standard deviation divided by the average). */
export const relativeSpread = list => {
  const middle = average(list);
  return Math.sqrt(list.reduce((sum, value) => sum + (value - middle) ** 2, 0) / list.length) / middle;
};
