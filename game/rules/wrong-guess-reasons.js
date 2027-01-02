// Why a square is wrong, in words anybody can check on the board. It is told only the board, the Peppers found and the guess, never the answer.
// The player's own crosses don't count either: were they part of a reason, it could be wrong, or give away that one of them is.
import { PEPPER, columnOf, rowOf, rulesOut, touches } from './board-logic.js';

const NAME = { row: 'row', col: 'column', patch: 'color' };

/** The rule a square breaks with the Peppers found so far: { rule: 'row'|'col'|'patch'|'touch'|'none', at: her square or -1, text }. No text when it breaks none. */
export function clash({ n, r, st }, i) {
  for (let k = 0; k < n * n; k++) {
    if (st[k] !== PEPPER || k === i || !rulesOut(n, r, k, i)) continue;
    const rule =
      rowOf(n, k) === rowOf(n, i)
        ? 'row'
        : columnOf(n, k) === columnOf(n, i)
          ? 'col'
          : r[k] === r[i]
            ? 'patch'
            : 'touch';
    return {
      rule,
      at: k,
      text:
        rule === 'touch'
          ? 'Too close. Two Peppers never touch, not even at a corner.'
          : `This ${NAME[rule]} already has its Pepper.`,
    };
  }
  return { rule: 'none', at: -1, text: '' };
}

/** The same, and when no rule is broken yet: a row, column or color that a Pepper here would leave without a free square ('full').
    cells: what to look at. out: those of them that the found Peppers rule out already. past: the reason once the board is over. */
export function why(g, i) {
  const { n, r, st } = g;
  const c = clash(g, i);
  const all = [...Array(n * n).keys()];
  if (c.text) {
    const same = {
      row: k => rowOf(n, k) === rowOf(n, i),
      col: k => k % n === i % n,
      patch: k => r[k] === r[i],
      touch: k => touches(n, k, c.at),
    }[c.rule];
    return {
      ...c,
      cells: all.filter(same),
      out: [],
      past: c.rule === 'touch' ? 'It touched a Pepper.' : `This ${NAME[c.rule]} already had its Pepper.`,
    };
  }
  const found = all.filter(k => st[k] === PEPPER);
  const taken = all.map(k => found.some(p => p === k || rulesOut(n, r, p, k)));
  const groups = [];
  for (let a = 0; a < n; a++) groups.push(['row', all.filter(k => rowOf(n, k) === a)]);
  for (let a = 0; a < n; a++) groups.push(['col', all.filter(k => k % n === a)]);
  for (const a of new Set(r)) groups.push(['patch', all.filter(k => r[k] === a)]);
  let best = null;
  let few = 1e9; // the one with the fewest free squares before the guess is the easiest to see
  for (const [rule, cells] of groups) {
    if (cells.includes(i) || cells.some(k => st[k] === PEPPER)) continue;
    const free = cells.filter(k => !taken[k]);
    if (free.length < few && free.every(k => rulesOut(n, r, i, k))) {
      few = free.length;
      best = {
        rule: 'full',
        of: rule,
        at: -1,
        cells,
        out: cells.filter(k => taken[k]),
        text: `Not here. The framed ${NAME[rule]} would have no free square left.`,
        past: `The framed ${NAME[rule]} had no free square left.`,
      };
    }
  }
  return best || { rule: 'none', at: -1, cells: [], out: [], text: '', past: '' };
}
