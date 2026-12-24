// What is in a player's chests. Every player has a secret here, and it decides the chests, ten to a seed. The phone gets the
// seeds for the chests it is at and a few more, so chests open without a connection too, but nobody can pick a lucky one.
import { randomBytes } from 'node:crypto';
import { BATCH, CARDS, SEED, bookOf, chestsIn, stepsOf } from '../../game/cards.js';
import { hash } from './shared.js';

export const AHEAD = 2;
/** Books from before 1.15 made their own seed. They are taken over as they are until this day, and stay as they are for good. */
export const TAKEOVER = '2027-01-10';
/** From this day on, no more Christmas chests arrive, not even ones opened in time without a connection. */
export const SEALED = '2027-01-20';
const seedOf = (luck, k) => hash(`chest:${luck}:${k}`).slice(0, 16), clean = (seed, log) => typeof seed === 'string' && SEED.test(seed) && typeof log === 'string' && log.length <= 60000 ? stepsOf(log).join('') : '';

export function chests({ sql, now }) {
  const day = () => new Date(now()).toISOString().slice(0, 10);
  /** Notes how far a book has come, as long as Christmas chests may still arrive. A log can be made up, so it is never noted as longer than the player can have paid for. */
  const seen = async (pid, log) => { if (day() < SEALED && typeof log === 'string' && log.length <= 60000) await sql`update players set steps = greatest(steps, least(${stepsOf(log).length}::int, 30 + (3 * levels + 60 * greatest(0, ceil(extract(epoch from ${new Date(now()).toISOString()}::timestamptz - at) / 86400))::int) / 8)) where pid = ${pid}`; };
  return {
    seen,
    /** The seeds for a player's next chests. The first time, the book the phone has so far is taken over. own: the phone's book has no seeds from here yet. */
    async hand(pid, seed, log, own) {
      const mine = clean(seed, log), first = { seed: mine ? seed : '', log: mine, ...(mine && day() >= TAKEOVER && { late: true }) };
      await sql`update players set luck = coalesce(luck, ${randomBytes(16).toString('hex')}), old = ${JSON.stringify(first)}::jsonb where pid = ${pid} and (luck is null or old is null or ${!!(own && mine)}::boolean and old->>'log' = '')`; await seen(pid, mine);
      const [p] = await sql`select luck, old from players where pid = ${pid}`, from = chestsIn(p.old.log), upTo = Math.max(0, Math.floor((chestsIn(mine) - from) / BATCH)) + AHEAD;
      return { ok: true, seed: p.old.seed || seedOf(p.luck, 'first'), log: p.old.log, from, keys: Array.from({ length: upTo + 1 }, (_, k) => seedOf(p.luck, k)) };
    },
    /** A player's cards as others see them, worked out from the secret here and only the log from the save. */
    shown({ luck, old, steps, save }, most) {
      const C = save.cards && typeof save.cards === 'object' ? save.cards : {};
      if (!luck || !old) return day() < TAKEOVER ? bookOf({ seed: C.seed, log: C.log }, most) : bookOf();
      const log = typeof C.log === 'string' && C.log.length <= 60000 && C.log.startsWith(old.log) ? C.log : old.log, from = chestsIn(old.log), start = stepsOf(old.log).length;
      const festive = s => s === 'x' || s[0] === 'm' && CARDS[parseInt(s.slice(1), 36)]?.ed === 'x';
      return bookOf({ seed: old.seed || seedOf(luck, 'first'), log, from, keys: k => seedOf(luck, k) }, most, (s, i) => old.late && i < start || day() >= SEALED && i >= steps && festive(s));
    },
  };
}
