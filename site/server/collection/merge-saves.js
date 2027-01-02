// Two saved games of one player, the best of both: nothing that was reached is ever taken back.
// The same fields are compared in the database by read() in books.js, and by absorb() on the phone. A new field of the saved game belongs in all three.
import { asObject } from '../../../game/lib/checked-values.js';
import { joinJars, tidyJar } from '../../../game/rules/packs/treats.js';
import { packSteps } from '../../../game/rules/packs/pack-log.js';

/** The log of the packs, without anything that is no step. Empty for what is no text. */
export const logText = value => (typeof value === 'string' ? packSteps(value).join('') : '');

/** was: the saved game that is here. now: the one that has just come in. */
export function mergeSaves(was, now) {
  const a = asObject(was),
    b = asObject(now),
    out = { ...a, ...b },
    num = v => (Number.isFinite(v) ? v : 0),
    join = (f, pick) => {
      if (f in a) {
        const o = { ...asObject(b[f]) };
        for (const [k, v] of Object.entries(asObject(a[f]))) o[k] = k in o ? pick(v, o[k]) : v;
        out[f] = o;
      }
    };
  for (const f of ['lvl', 'won', 'naps', 'rushed', 'rushBest', 'rushRuns'])
    if (f in a) out[f] = Math.max(num(a[f]), num(b[f]));
  const least = (x, y) => Math.min(...[x, y].filter(Number.isFinite));
  join('stars', (x, y) => Math.max(num(x), num(y)));
  join('best', least);
  join('fast', least);
  join('daily', (x, y) => y);
  join('late', (x, y) => y);
  if (a.jar) out.jar = b.jar ? joinJars(tidyJar(a.jar), tidyJar(b.jar)) : a.jar;
  if (logText(asObject(a.cards).log).length > logText(asObject(b.cards).log).length) out.cards = a.cards;
  return out;
}
