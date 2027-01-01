// Chance: numbers that are new each time, and numbers that can be had again from the same start.

/**
 * A generator that always gives the same row of numbers, from 0 up to 1, for the same start (the method is called mulberry32).
 * Boards and packs are dealt with it, so this must never change: what a player owns is worked out again from it.
 * @param {number} start a whole number of 32 bits. How a text becomes one is up to whoever asks: boards and packs each have a way of their own
 * @returns {() => number}
 */
export function seededRandom(start) {
  let state = start;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Any number from `low` up to `high`. */
export const randomBetween = (low, high) => low + Math.random() * (high - low);

/** One thing out of a list, undefined when it is empty. */
export const randomItem = list => list[(Math.random() * list.length) | 0];

/** A secret as text: so many bytes nobody can guess, two letters or digits (0-9, a-f) for each. */
export const randomHex = bytes =>
  [...crypto.getRandomValues(new Uint8Array(bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
