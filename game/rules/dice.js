// Dice that always fall the same way for the same text, and the seeds they are thrown with. What is in a chest or a pack is never stored: it is thrown again
// from its seed every time the game starts. So nothing in this file may ever change, or every player's cards would be others.
//
// The boards have dice of their own, in the files of the board rules. They look alike, but turn the text into the first number in another way and so fall differently:
// these here decide what is in packs, those which boards there are. Each must stay as it is, so they can't be made one.

/** Dice for a text: each call gives the next number, from 0 up to but not 1. */
export function dice(text) {
  let hash = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  let state = Math.imul(hash ^ (hash >>> 16), 2246822507) >>> 0;
  state = (Math.imul(state ^ (state >>> 13), 3266489909) ^ 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** What a seed looks like: 16 characters, 0 to 9 and a to f. */
export const SEED = /^[0-9a-f]{16}$/;
/** A seed by chance, for a game without a server. */
export const newSeed = () =>
  [...crypto.getRandomValues(new Uint8Array(8))].map(byte => byte.toString(16).padStart(2, '0')).join('');

/** One seed from the server is for so many packs or chests. */
export const PACKS_PER_SEED = 10;
/** Do the seeds come from the server? `from` is -1 until they do. */
export const hasServerSeeds = ({ from }) => Number.isInteger(from) && from >= 0;
/**
 * The seed for pack or chest number n, or undefined when it still has to be fetched.
 * seed: the game's own, for everything before number `from`. keys: the server's from there on, one text with a space between them, or a function that gives seed number k.
 */
export const seedFor = ({ seed, from, keys }, n) => {
  if (!hasServerSeeds({ from }) || n < from) return seed;
  const k = Math.floor((n - from) / PACKS_PER_SEED),
    found = typeof keys === 'function' ? keys(k) : typeof keys === 'string' ? keys.split(' ')[k] : '';
  return typeof found === 'string' && SEED.test(found) ? found : undefined;
};
