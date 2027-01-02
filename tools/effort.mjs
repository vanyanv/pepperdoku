// How much work a board is, for the scripts that put levels in order. Nothing in the game itself uses this.
import { TECHNIQUES } from '../game/rules/board-rating.js';
import { applyStep, nextStep } from '../game/rules/board-hints.js';

/** Solves a board step by step. d: the weight of every deduction it takes, deep: how many of them are "what if" steps. null when reasoning alone doesn't get there. */
export function work({ n, r, s }) {
  const state = new Uint8Array(n * n);
  let d = 0,
    deep = 0,
    m;
  while ((m = nextStep({ n, r, s, state }))) {
    applyStep(state, m);
    const t = TECHNIQUES[m.tech];
    d += t.weight;
    if (t.tier === 4) deep++;
  }
  return state.filter(v => v === 2).length === n ? { n, d, deep } : null;
}
/** About how long a board takes compared with an ordinary 8 by 8. Fitted to 875 solves by five players in December 2026: one more row is 23% more time,
    twice the reasoning 32%. It explains about a quarter of the differences, so it is good for a row of levels and not for a single one. */
export const effort = ({ n, d }) => Math.exp(0.211 * (n - 8) + 0.4 * Math.log(d / 55));
