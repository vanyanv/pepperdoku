// After a lost try the same puzzle comes back turned, mirrored and recoloured, so remembered squares are no help.
// A turn is orientation + 8 * colour shift. Moves are always logged in the level's own coordinates.
import { colOf } from './board-logic.js';
export const cellOf = (turn, n, i) => {
  let y = (i / n) | 0,
    x = i % n;
  if (turn & 4) [y, x] = [x, y];
  if (turn & 1) x = n - 1 - x;
  if (turn & 2) y = n - 1 - y;
  return y * n + x;
};
export function turned({ n, r, s, t }, turn) {
  if (!turn) return { n, r, s: String(s), t };
  const ids = [...new Set(r)].sort(),
    shift = turn >> 3;
  let R = '',
    S = '';
  for (let i = 0; i < n * n; i++) {
    const c = cellOf(turn, n, i);
    R += ids[(ids.indexOf(r[c]) + shift) % ids.length];
    if (colOf(s, (c / n) | 0) === c % n) S += (i % n).toString(36);
  }
  return { n, r: R, s: S, t };
}
export function nextTurn(turn, n) {
  const o = ((turn % 8) + 1 + Math.floor(Math.random() * 7)) % 8,
    c = ((turn >> 3) + 1 + Math.floor(Math.random() * (n - 1))) % n;
  return o + 8 * c;
}
