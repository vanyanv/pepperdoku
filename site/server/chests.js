// What is in a player's chests. Every player has a secret here, and it decides the chests, ten to a seed. The phone gets the
// seeds for the chests it is at and a few more, so chests open without a connection too, but nobody can pick a lucky one.
import { randomBytes } from 'node:crypto';
import { BATCH, CARDS, SEED, bookOf, chestsIn, earned, stepsOf } from '../../game/cards.js';
import { collection, earnedIn, freePacks, packsIn, tidyJar } from '../../game/packs.js';
import { DAY, hash } from './shared.js';

export const AHEAD = 2;
/** Books from before 1.15 made their own seed. They are taken over as they are until this day, and stay as they are for good. */
export const TAKEOVER = '2027-01-10';
/** From this day on, no more Christmas chests arrive, not even ones opened in time without a connection. */
export const SEALED = '2027-01-20';
/** So many days of a guest's jar count when they sign up. */
const GUEST = 90;
const seedOf = (luck, k) => hash(`chest:${luck}:${k}`).slice(0, 16), packSeed = (luck, k) => hash(`pack:${luck}:${k}`).slice(0, 16), clean = (seed, log) => typeof seed === 'string' && SEED.test(seed) && typeof log === 'string' && log.length <= 60000 ? stepsOf(log).join('') : '';

const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

/** list: everything the five-card packs hold, see game/packs.js. */
export function chests({ sql, now, list = [] }) {
  const dayAt = t => new Date(t).toISOString().slice(0, 10), day = () => dayAt(now());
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
    /**
     * The seeds for a player's next five-card packs, their free packs, and the treats they brought along. Those are set once, from the
     * account's saved game, and never again. ready: false until that game has arrived. A guest has neither, and keeps count on the phone.
     */
    async deal(pid, log) {
      await sql`update players set luck = coalesce(luck, ${randomBytes(16).toString('hex')}) where pid = ${pid}`;
      let [p] = await sql`select p.luck, p.jar, a.uid, a.save, extract(epoch from a.at)::float8 * 1000 as at from players p left join accounts a on a.pid = p.pid where p.pid = ${pid}`;
      if (p.uid && p.save && !p.jar) { // a guest who already played by the new rules brings a jar, but never one with more than the game shows
        const all = earned(p.save), theirs = obj(p.save.jar), jar = { was: theirs.days ? tidyJar(theirs, { was: all }).was : all, from: theirs.days ? dayAt(now() - GUEST * DAY) : dayAt(now() - DAY) };
        await sql`update players set jar = ${JSON.stringify(jar)}::jsonb where pid = ${pid} and jar is null`; [p] = [{ ...p, ...(await sql`select jar from players where pid = ${pid}`)[0] }];
      }
      const n = Math.min(packsIn(log), 20000); return { ok: true, ready: !p.uid || !!p.jar, keys: Array.from({ length: Math.floor(n / BATCH) + AHEAD + 1 }, (_, k) => packSeed(p.luck, k)), free: p.uid ? freePacks(p.at) : 0, ...(p.jar && { was: p.jar.was }) };
    },
    /** What a player has from five-card packs, as others see it. at: when the account was made. old: their book of old chests. cap: treats the server can believe. */
    found({ luck, jar, save, at }, old, cap = Infinity) {
      const P = obj(save.packs), had = [...Object.keys(old.own), ...Object.keys(old.shiny)]; if (!luck || !jar) return collection({ list, had, log: '' });
      const treats = earnedIn(tidyJar({ ...obj(save.jar), was: jar.was }, { from: jar.from, to: dayAt(now() + DAY) })); // a day that has not begun anywhere pays nothing
      return collection({ list, had, seed: '', from: 0, keys: k => packSeed(luck, k), log: P.log, most: Math.min(cap, treats) - old.spent + old.back, free: freePacks(at) });
    },
  };
}
