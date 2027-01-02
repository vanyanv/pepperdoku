// Signs that answers were worked out somewhere else and copied in. They only point out who is worth a look:
// a careful or very good player can show one of them too, so nothing here holds a score back.
import { average } from '../../../game/lib/math.js';

export const PLAYS = 60; // how many of a player's newest boards are read
export const ENOUGH = 10; // boards it takes before saying anything
const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];

/** Straight down, up or across, one line after another: how a list of answers is read, and hardly ever how a board is solved. */
export const inOrder = way =>
  way.length > 5 && [1, 2].some(k => [1, -1].some(d => way.every((w, i) => !i || w[k] - way[i - 1][k] === d)));
/** Nothing for most of the time, and then every Pepper right after the other. */
export const atOnce = way => {
  const T = way.map(w => w[0]),
    gaps = T.slice(1).map((t, i) => t - T[i]);
  return way.length > 5 && T[0] > 0.7 * T.at(-1) && mid(gaps) < 1200;
};
/** How strongly two rows of numbers go together, from -1 to 1. */
function correlation(a, b) {
  const x = average(a),
    y = average(b);
  let ab = 0,
    aa = 0,
    bb = 0;
  a.forEach((v, i) => {
    ab += (v - x) * (b[i] - y);
    aa += (v - x) ** 2;
    bb += (b[i] - y) ** 2;
  });
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/** Reads a player's newest boards. Each: { ms, n, slips, misses, finds, away, way, depth }; away, way and depth may be missing.
 *  Returns { read, signs: [{ why, c, of }] }: how many boards had their moves kept, and what stood out in how many of them. */
export function signs(plays) {
  const out = [],
    own = plays.filter(p => p.way && !p.finds),
    whole = own.filter(p => !(p.misses > 2)); // the 8-ball's finds aren't the player's, and a board that started over has no first find
  const often = (why, list, test) => {
    const c = list.filter(test).length;
    if (list.length >= ENOUGH && c >= 4 && c >= list.length / 4) out.push({ why, c, of: list.length });
  };
  often('order', own, p => inOrder(p.way));
  often('burst', whole, p => atOnce(p.way));
  often(
    'left',
    plays.filter(p => p.away != null),
    p => p.away > 15000 && p.away < 9e5 && !p.slips && p.ms < 3000 * p.n,
  ); // away from the game while the board was open, then solved at once
  const deep = plays.filter(p => p.depth > 0),
    D = deep.map(p => Math.log(p.depth)),
    mean = average(D);
  if (
    deep.length >= 30 &&
    Math.sqrt(D.reduce((a, b) => a + (b - mean) ** 2, 0) / D.length) > 0.3 &&
    correlation(
      deep.map(p => Math.log(p.ms)),
      D,
    ) < 0.1
  )
    out.push({ why: 'flat', c: deep.length, of: deep.length }); // hard boards take people longer
  return { read: own.length, signs: out };
}
