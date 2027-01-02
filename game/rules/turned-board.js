// After a lost try the same puzzle comes back turned, mirrored and recoloured, so remembered squares are no help.
// A turn is orientation + 8 * colour shift. Moves are always logged in the level's own coordinates.
import { isHome } from './board-logic.js';

/** Where square i of a turned board is on the level's own board. */
export const cellOf = (turn, n, i) => {
  let y = Math.floor(i / n);
  let x = i % n;
  if (turn & 4) [y, x] = [x, y];
  if (turn & 1) x = n - 1 - x;
  if (turn & 2) y = n - 1 - y;
  return y * n + x;
};

/** The board as it looks after this turn, with its answer. */
export function turned({ n, r, s, t }, turn) {
  if (!turn) return { n, r, s: String(s), t };
  const letters = [...new Set(r)].sort();
  const shift = turn >> 3;
  let patches = '';
  let answer = '';
  for (let i = 0; i < n * n; i++) {
    const own = cellOf(turn, n, i);
    patches += letters[(letters.indexOf(r[own]) + shift) % letters.length];
    if (isHome(s, n, own)) answer += (i % n).toString(36);
  }
  return { n, r: patches, s: answer, t };
}

/** Another turn by chance, never the same orientation nor the same colours. */
export function nextTurn(turn, n) {
  const orientation = ((turn % 8) + 1 + Math.floor(Math.random() * 7)) % 8;
  const shift = ((turn >> 3) + 1 + Math.floor(Math.random() * (n - 1))) % n;
  return orientation + 8 * shift;
}
