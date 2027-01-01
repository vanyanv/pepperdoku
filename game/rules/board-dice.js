// The dice boards are made with: they always fall the same way for the same seed. Every shipped board depends on this exact order of throws.
import { seededRandom } from '../lib/random.js';

/** Dice for a seed, a number or a text. Each call gives the next throw, from 0 up to 1. */
export function diceFor(seed) {
  let hash = 2166136261;
  for (const letter of String(seed)) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return seededRandom(hash ^ (hash >>> 15));
}

/** The numbers 0 to count-1 in random order. */
export function shuffled(count, rand) {
  const list = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
