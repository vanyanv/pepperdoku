// What is in a player's chests and packs. Every player has a secret here, and it decides them, ten to a seed. The phone gets the
// seeds for those it is at and a few more, so they open without a connection too, but nobody can pick a lucky one.
import { asObject } from '../../../game/lib/checked-values.js';
import { DAY_MS, utcDay } from '../../../game/lib/dates.js';
import { CHEST_LOG_MOST } from '../../../game/rules/limits.js';
import { SEED } from '../../../game/rules/dice.js';
import { chestsIn, earned, stepsOf } from '../../../game/rules/old-chests.js';
import { LONGEST_LOG, packSteps, packsInLog } from '../../../game/rules/packs/pack-log.js';
import { freePacks } from '../../../game/rules/packs/prices.js';
import { tidyJar } from '../../../game/rules/packs/treats.js';
import { isoTime } from '../lib/iso-time.js';
import { randomHex } from '../lib/secrets.js';
import { SEALED, inChristmasSeason, isFestiveChest, isFestivePack, lastPlace } from './christmas.js';
import { batchesFor, chestSeed, packSeed } from './seeds.js';
import { TAKEOVER, showcases } from './showcase.js';

/** Of a book from before the server filled the chests, or from a guest, this much is taken over. */
const TAKEN = 1500,
  TAKEN_GUEST = 300;
/** So many days of a guest's jar count when they sign up. */
const GUEST = 90;

/** The log of a book that began elsewhere, as far as it makes sense. */
const takenOver = (seed, log, most) =>
  typeof seed === 'string' && SEED.test(seed) && typeof log === 'string' && log.length <= CHEST_LOG_MOST
    ? stepsOf(log).slice(0, most).join('')
    : '';
const logOf = value => (typeof value === 'string' && value.length <= LONGEST_LOG ? value : '');

/** list: everything the five-card packs hold, see game/rules/packs.js. */
export function chests({ sql, now, list = [] }) {
  const today = () => utcDay(now());
  /** Notes that a player has opened something, and how far each log had come when it last held something from Christmas, as long as that may still arrive. A log can be made up, so it is never noted as longer than the player can have paid for. most: how many steps of the pack log were found to be possible. */
  async function seen(pid, chestLog, packLog, most = Infinity) {
    const c = logOf(chestLog),
      p = logOf(packLog),
      steps = c && today() < SEALED ? lastPlace(stepsOf(c), isFestiveChest) : 0,
      snow = p && inChristmasSeason(today()) ? lastPlace(packSteps(p).slice(0, most), isFestivePack) : 0;
    if (!c && !p) return;
    await sql`update players set opened = true, steps = greatest(steps, least(${steps}::int, 30 + (3 * levels + 60 * greatest(0, ceil(extract(epoch from ${isoTime(now())}::timestamptz - at) / 86400))::int) / 8)),
      snow = greatest(snow, least(${snow}::int, 4 * (60 + levels + 45 * greatest(0, ceil(extract(epoch from ${isoTime(now())}::timestamptz - at) / 86400))::int))) where pid = ${pid} and (not opened or steps < ${steps}::int or snow < ${snow}::int)`;
  }
  /** The seeds for a player's next chests. The first time, the book the phone has so far is taken over. own: the phone's book has no seeds from here yet. */
  async function hand(pid, seed, log, own, guest = false) {
    const mine = takenOver(seed, log, guest ? TAKEN_GUEST : TAKEN),
      all = takenOver(seed, log),
      first = { seed: mine ? seed : '', log: mine, ...(mine && today() >= TAKEOVER && { late: true }) };
    await sql`update players set luck = coalesce(luck, ${randomHex(16)}), old = ${JSON.stringify(first)}::jsonb where pid = ${pid} and (luck is null or old is null or ${!!(own && mine)}::boolean and old->>'log' = '')`;
    await seen(pid, all);
    const [p] =
        await sql`select luck, old, levels, extract(epoch from at)::float8 * 1000 as at from players where pid = ${pid}`,
      from = chestsIn(p.old.log),
      n = batchesFor(Math.max(0, chestsIn(all) - from), p, now());
    return {
      ok: true,
      seed: p.old.seed || chestSeed(p.luck, 'first'),
      log: p.old.log,
      from,
      keys: Array.from({ length: n }, (_, k) => chestSeed(p.luck, k)),
    };
  }
  /**
   * An account's treats and days from before, set once from its saved game and never again. A guest who already played by the new rules brings a
   * jar, but never one with more than the game shows.
   */
  async function takeOverJar(pid) {
    const [{ save }] =
      await sql`select jsonb_build_object('stars', save->'stars', 'daily', save->'daily', 'late', save->'late', 'won', save->'won', 'rushed', save->'rushed', 'jar', save->'jar') as save from accounts where pid = ${pid}`;
    const all = earned(save),
      theirs = asObject(save.jar),
      jar = {
        was: theirs.days ? tidyJar(theirs, { was: all }).was : all,
        from: theirs.days ? utcDay(now() - GUEST * DAY_MS) : utcDay(now() - DAY_MS),
      };
    await sql`update players set jar = ${JSON.stringify(jar)}::jsonb where pid = ${pid} and jar is null`;
    return (await sql`select jar from players where pid = ${pid}`)[0];
  }
  /**
   * The seeds for a player's next five-card packs, their free packs, and the treats they brought along. Those are set once, from the
   * account's saved game, and never again. ready: false until that game has arrived. A guest has neither, and keeps count on the phone.
   */
  async function deal(pid, log) {
    let [p] =
      await sql`with p as (update players set luck = coalesce(luck, ${randomHex(16)}) where pid = ${pid} returning *) select p.pid, p.luck, p.kept, p.jar, p.levels, extract(epoch from p.at)::float8 * 1000 as at, a.uid, a.save is not null as has, extract(epoch from a.at)::float8 * 1000 as made from p left join accounts a on a.pid = p.pid`;
    if (p.uid && p.has && !p.jar) p = { ...p, ...(await takeOverJar(pid)) };
    if (!p.uid) await seen(pid, '', log); // of an account, that is noted when its game is saved
    return {
      ok: true,
      ready: !p.uid || !!p.jar,
      keys: Array.from({ length: batchesFor(packsInLog(log), p, now()) }, (_, k) => packSeed(p, k)),
      free: p.uid ? freePacks(p.made) : 0,
      ...(p.jar && { was: p.jar.was }),
    };
  }
  return { seen, hand, deal, ...showcases({ now, list }) };
}
