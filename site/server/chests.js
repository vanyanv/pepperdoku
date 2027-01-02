// What is in a player's chests. Every player has a secret here, and it decides the chests, ten to a seed. The phone gets the
// seeds for the chests it is at and a few more, so chests open without a connection too, but nobody can pick a lucky one.
import { randomBytes } from 'node:crypto';
import { CHEST_LOG_MOST } from '../../game/rules/limits.js';
import { BATCH, CARDS, SEED, bookOf, chestsIn, earned, favourite, stepsOf } from '../../game/rules/old-chests.js';
import {
  LATE,
  LONGEST,
  OLD,
  TRUST,
  believed,
  collection,
  freePacks,
  packOf,
  packSteps,
  packsIn,
  paidBy,
  tidyJar,
} from '../../game/rules/packs.js';
import { item } from '../../game/data/pieces.js';
import { DAY, hash } from './shared.js';

export const AHEAD = 1;
/** How many chests or packs somebody can have opened at the very most, by what the server itself knows of them. Seeds for more than that are never handed out, whatever a log says. at: when it first saw the player.
 *  Repeats give so many treats back that somebody who plays every day opens up to 45 packs a day after a while. On the first day it goes up by the hour. */
export const room = ({ at, levels = 0 }, now) => {
  const days = Math.max(0, (now - at) / DAY);
  return 2 * levels + (days < 1 ? Math.min(105, 30 + 10 * Math.ceil(days * 24)) : 60 + 45 * Math.ceil(days));
};
const batches = (opened, p, now) =>
  Math.max(1, Math.min(Math.floor(opened / BATCH) + 1 + AHEAD, Math.ceil(room(p, now) / BATCH)));
/** So many batches of a guest's packs stay as they are at sign-up: the ones already started. The rest is new, so nobody can pick an account by what is still to come. */
export const keeps = (opened, p, now) => Math.min(Math.ceil(opened / BATCH), Math.ceil(room(p, now) / BATCH));
/** Of a book from before the server filled the chests, or from a guest, this much is taken over. */
const TAKEN = 1500,
  TAKEN_GUEST = 300;
/** Goes up when the rules for what others see change, so it is worked out again. */
const SHOWN = 2;
/** Books from before 1.15 made their own seed. They are taken over as they are until this day, and stay as they are for good. */
export const TAKEOVER = '2027-01-10';
/** From this day on, no more Christmas chests arrive, not even ones opened in time without a connection. */
export const SEALED = '2027-01-20';
/** Is it the time of the year when packs from Christmas may still arrive? It begins on December 1. day: 2026-12-24. */
export const inChristmasSeason = day => day.slice(5) >= '12-01' || day.slice(5) < SEALED.slice(5);
/** So many days of a guest's jar count when they sign up. */
const GUEST = 90;
/** What a batch of ten packs is made from. */
export const packSeed = (p, k) =>
  hash(`pack:${p.kept == null || k < p.kept ? p.luck : `${p.luck}:${p.pid}`}:${k}`).slice(0, 16);
const seedOf = (luck, k) => hash(`chest:${luck}:${k}`).slice(0, 16),
  clean = (seed, log, most) =>
    typeof seed === 'string' && SEED.test(seed) && typeof log === 'string' && log.length <= CHEST_LOG_MOST
      ? stepsOf(log).slice(0, most).join('')
      : '';
const festive = s => s === 'x' || (s[0] === 'm' && CARDS[parseInt(s.slice(1), 36)]?.ed === 'x'),
  snowy = s => s.length === 1 && !!OLD[packOf(s)]?.season;
const upTo = (steps, is) => {
  for (let i = steps.length; i > 0; i--) if (is(steps[i - 1])) return i;
  return 0;
}; // the place of the last one, counted from 1

const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** list: everything the five-card packs hold, see game/rules/packs.js. */
export function chests({ sql, now, list = [] }) {
  const dayAt = t => new Date(t).toISOString().slice(0, 10),
    day = () => dayAt(now());
  const text = v => (typeof v === 'string' && v.length <= LONGEST ? v : ''),
    season = () => inChristmasSeason(day());
  /** Notes that a player has opened something, and how far each log had come when it last held something from Christmas, as long as that may still arrive. A log can be made up, so it is never noted as longer than the player can have paid for. most: how many steps of the pack log were found to be possible. */
  async function seen(pid, chestLog, packLog, most = Infinity) {
    const c = text(chestLog),
      p = text(packLog),
      steps = c && day() < SEALED ? upTo(stepsOf(c), festive) : 0,
      snow = p && season() ? upTo(packSteps(p).slice(0, most), snowy) : 0;
    if (!c && !p) return;
    await sql`update players set opened = true, steps = greatest(steps, least(${steps}::int, 30 + (3 * levels + 60 * greatest(0, ceil(extract(epoch from ${new Date(now()).toISOString()}::timestamptz - at) / 86400))::int) / 8)),
      snow = greatest(snow, least(${snow}::int, 4 * (60 + levels + 45 * greatest(0, ceil(extract(epoch from ${new Date(now()).toISOString()}::timestamptz - at) / 86400))::int))) where pid = ${pid} and (not opened or steps < ${steps}::int or snow < ${snow}::int)`;
  }
  const box = {
    seen,
    /** The seeds for a player's next chests. The first time, the book the phone has so far is taken over. own: the phone's book has no seeds from here yet. */
    async hand(pid, seed, log, own, guest = false) {
      const mine = clean(seed, log, guest ? TAKEN_GUEST : TAKEN),
        all = clean(seed, log),
        first = { seed: mine ? seed : '', log: mine, ...(mine && day() >= TAKEOVER && { late: true }) };
      await sql`update players set luck = coalesce(luck, ${randomBytes(16).toString('hex')}), old = ${JSON.stringify(first)}::jsonb where pid = ${pid} and (luck is null or old is null or ${!!(own && mine)}::boolean and old->>'log' = '')`;
      await seen(pid, all);
      const [p] =
          await sql`select luck, old, levels, extract(epoch from at)::float8 * 1000 as at from players where pid = ${pid}`,
        from = chestsIn(p.old.log),
        n = batches(Math.max(0, chestsIn(all) - from), p, now());
      return {
        ok: true,
        seed: p.old.seed || seedOf(p.luck, 'first'),
        log: p.old.log,
        from,
        keys: Array.from({ length: n }, (_, k) => seedOf(p.luck, k)),
      };
    },
    /** A player's cards as others see them, worked out from the secret here and only the log from the save. */
    shown({ luck, old, steps, save }, most) {
      const C = save.cards && typeof save.cards === 'object' ? save.cards : {};
      if (!luck || !old) return day() < TAKEOVER ? bookOf({ seed: C.seed, log: C.log }, most) : bookOf();
      const log =
          typeof C.log === 'string' && C.log.length <= CHEST_LOG_MOST && C.log.startsWith(old.log) ? C.log : old.log,
        from = chestsIn(old.log),
        start = stepsOf(old.log).length;
      return bookOf(
        { seed: old.seed || seedOf(luck, 'first'), log, from, keys: k => seedOf(luck, k) },
        most,
        (s, i) => (old.late && i < start) || (day() >= SEALED && i >= steps && festive(s)),
      );
    },
    /**
     * The seeds for a player's next five-card packs, their free packs, and the treats they brought along. Those are set once, from the
     * account's saved game, and never again. ready: false until that game has arrived. A guest has neither, and keeps count on the phone.
     */
    async deal(pid, log) {
      let [p] =
        await sql`with p as (update players set luck = coalesce(luck, ${randomBytes(16).toString('hex')}) where pid = ${pid} returning *) select p.pid, p.luck, p.kept, p.jar, p.levels, extract(epoch from p.at)::float8 * 1000 as at, a.uid, a.save is not null as has, extract(epoch from a.at)::float8 * 1000 as made from p left join accounts a on a.pid = p.pid`;
      if (p.uid && p.has && !p.jar) {
        // a guest who already played by the new rules brings a jar, but never one with more than the game shows
        [{ save: p.save }] =
          await sql`select jsonb_build_object('stars', save->'stars', 'daily', save->'daily', 'late', save->'late', 'won', save->'won', 'rushed', save->'rushed', 'jar', save->'jar') as save from accounts where pid = ${pid}`;
        const all = earned(p.save),
          theirs = obj(p.save.jar),
          jar = {
            was: theirs.days ? tidyJar(theirs, { was: all }).was : all,
            from: theirs.days ? dayAt(now() - GUEST * DAY) : dayAt(now() - DAY),
          };
        await sql`update players set jar = ${JSON.stringify(jar)}::jsonb where pid = ${pid} and jar is null`;
        [p] = [{ ...p, ...(await sql`select jar from players where pid = ${pid}`)[0] }];
      }
      if (!p.uid) await seen(pid, '', log); // of an account, that is noted when its game is saved
      return {
        ok: true,
        ready: !p.uid || !!p.jar,
        keys: Array.from({ length: batches(packsIn(log), p, now()) }, (_, k) => packSeed(p, k)),
        free: p.uid ? freePacks(p.made) : 0,
        ...(p.jar && { was: p.jar.was }),
      };
    },
    /** What a player has from five-card packs, as others see it. at: when the account was made. old: their book of old chests. cap: treats the server can believe. */
    found({ pid, luck, kept, jar, save, at, snow, levels = 0 }, old, cap = Infinity) {
      const P = obj(save.packs),
        had = [...Object.keys(old.own), ...Object.keys(old.shiny)];
      if (!luck || !jar) return collection({ list, had, log: '' });
      const treats = believed(
        tidyJar({ ...obj(save.jar), was: jar.was }, { from: jar.from, to: dayAt(now() + DAY) }),
        levels,
      ); // a day that has not begun anywhere pays nothing
      return collection({
        list,
        had,
        seed: '',
        from: 0,
        keys: k => packSeed({ pid, luck, kept }, k),
        log: P.log,
        most: Math.min(cap, treats) - old.spent + old.back,
        free: freePacks(at),
        blank: season() ? undefined : (s, i) => i >= (snow || 0) && snowy(s),
      });
    },
    /**
     * Everything others can see of a player's cards, outfit and small records. a.since: when the server first saw the player, which can be before the account was made. steps: how far the pack log could be followed. A card book is replayed from the player's own save, so it can only hold what
     * a seed and enough treats would have given. Levels work offline and the save comes from the phone, so the treats are capped by what this server has seen of the player.
     */
    showcase(a) {
      a = { ...a, save: obj(a.save) };
      const days = Math.max(0, Math.ceil((now() - Math.min(a.at, a.since ?? a.at)) / DAY)),
        whole = (v, most) => (Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), most) : 0);
      const old = box.shown(a, Math.min(150 + 3 * a.levels + 60 * days, earned(a.save))),
        liked = favourite(obj(a.save.cards).fav, old);
      // naps and Rush are counted on the phone, so they are capped at what somebody could have done
      const all = {
        v: SHOWN,
        n: list.length,
        day: day(),
        lv: a.levels,
        own: old.own,
        shiny: old.shiny,
        fav: liked,
        head: liked,
        naps: whole(a.save.naps, 2000 + 12 * a.levels + 2000 * days),
        rush: whole(a.save.rushBest, 60),
      };
      if (!list.length || !a.jar) return all; // Five-card packs, once there is a list of what they hold. Playing by their rules, a day pays up to 30 for the daily and what believed() takes for the rest
      const { own, steps } = box.found(
          a,
          old,
          150 + LATE + Math.max(3 * a.levels, paidBy(a.levels)) + (TRUST + 30) * days,
        ),
        P = obj(a.save.picks),
        has = (id, outfit) =>
          Object.hasOwn(own, id) && list.some(t => t.id === id && t.kind > 9 === outfit) ? id : '';
      const card = String(P.card || '')
        .split(' ')
        .filter(id => has(id, false) || (Object.hasOwn(own, id) && !list.some(t => t.id === id)))
        .join(' ');
      return {
        ...all,
        steps,
        found: own,
        wear: a.boss && item(P.wear)?.outfit ? P.wear : has(P.wear, true),
        /* whoever looks after the game may try every outfit */ card,
        head: card.split(' ')[0] || liked,
      };
    },
    /** Is what others see of a player out of date? s: { v, n, day, lv } from the last time, levels: how many they have now. */
    stale: (s, levels) => !s || s.v !== SHOWN || s.n !== list.length || s.day !== day() || levels - s.lv >= 10,
  };
  return box;
}
