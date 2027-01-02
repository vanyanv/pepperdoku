// What a player with an account owns: cards, outfits, and the packs they came from. It is written down here and only here; a phone
// just has a copy. books.log is every pack, card and wish in order, and only gets longer. owned has one row for each thing, for good.
//
// To give somebody something, for a purchase or as a present, add a row to gifts (its id is the order's, so it can't count twice):
//   insert into gifts (id, pid, item, why) values ('order-123', '<players.pid>', 'galaxy', 'bought');
// The next time that player's game asks for anything, the thing is theirs, on every device.
import { asObject } from '../../../game/lib/checked-values.js';
import { DAY_MS, utcDay } from '../../../game/lib/dates.js';
import { believedTreats, joinJars, tidyJar } from '../../../game/rules/packs/treats.js';
import { freePacks } from '../../../game/rules/packs/prices.js';
import { isPackStep, packSteps } from '../../../game/rules/packs/pack-log.js';
import { takeStep } from '../../../game/rules/packs/replay.js';
import { canStillBeDone } from '../../../game/rules/packs/todays-packs.js';
import { badRequest, busy, signedOut } from '../lib/errors.js';
import { isoTime } from '../lib/iso-time.js';
import { logText } from './merge-saves.js';
import { replays } from './replay.js';
import { mostOpened, packSeed } from './seeds.js';

/** No jar is older than this day. */
export const JARS = '2026-12-01';
/** So many older saved games stay, one a day. */
const COPIES = 7;
/** How often something is tried again when another device was quicker. */
const TRIES = 5;

/** Does fn until it gives an answer. Null means that somebody else was quicker. */
async function untilDone(fn) {
  for (let i = 0; i < TRIES; i++) {
    const r = await fn();
    if (r) return r;
  }
  throw busy();
}
/** Does the request for one pack, card or wish make sense? */
const isTap = ({ id, at, step: what }) =>
  typeof id === 'string' &&
  /^[0-9a-f]{16}$/.test(id) &&
  Number.isInteger(at) &&
  at >= 0 &&
  typeof what === 'string' &&
  what !== '' &&
  what[0] !== '=' &&
  packSteps(what).join() === what;

/** box: chests() of the same server. */
export function books({ sql, now, list, box }) {
  const hasList = list.length > 0,
    { terms, follow, settle, things, snowIn } = replays({ now, list, box });
  /** Everything needed to work on a player's book. news: the saved game that has just come in, to see whether it lacks something that the one here has. */
  async function read(pid, news = null) {
    const [p] =
      await sql`with n as (select ${news}::jsonb as s) select p.pid, p.luck, p.kept, p.jar, p.old, p.steps, p.snow, p.levels, p.opened, extract(epoch from p.at)::float8 * 1000 as since, extract(epoch from a.at)::float8 * 1000 as at, a.uid, a.rev, a.boss, a.save is not null as has, b.log, b.last,
        jsonb_build_object('jar', a.save->'jar', 'packs', a.save->'packs', 'cards', a.save->'cards') as save,
        (select jsonb_agg(jsonb_build_object('id', g.id, 'item', g.item) order by g.at, g.id) from gifts g where g.pid = p.pid and g.taken is null) as gifts,
        n.s is not null and a.save is not null and (
          exists (select 1 from unnest(array['lvl', 'won', 'naps', 'rushed', 'rushBest', 'rushRuns']) k where a.save->k is not null and not coalesce(n.s->k >= a.save->k, false))
          or exists (select 1 from unnest(array['jar', 'packs', 'picks', 'prefs', 'hide']) k where a.save->k is not null and n.s->k is null)
          or length(coalesce(a.save->'cards'->>'log', '')) > length(coalesce(n.s->'cards'->>'log', ''))
          or exists (select 1 from unnest(array['stars', 'best', 'fast', 'daily', 'late']) k cross join lateral (select 1 from jsonb_each(case when jsonb_typeof(a.save->k) = 'object' then a.save->k else '{}' end) o left join jsonb_each(case when jsonb_typeof(n.s->k) = 'object' then n.s->k else '{}' end) m on m.key = o.key where m.key is null or k = 'stars' and m.value < o.value limit 1) x)
          or exists (select 1 from jsonb_each(case when jsonb_typeof(a.save->'jar'->'days') = 'object' then a.save->'jar'->'days' else '{}' end) o left join jsonb_each(case when jsonb_typeof(n.s->'jar'->'days') = 'object' then n.s->'jar'->'days' else '{}' end) m on m.key = o.key where m.key is null or m.value->0 < o.value->0 or m.value->1 < o.value->1 or m.value->2 < o.value->2)
        ) as less
      from n cross join players p join accounts a on a.pid = p.pid left join books b on b.pid = p.pid where p.pid = ${pid}`;
    if (!p) throw signedOut();
    return p;
  }
  /**
   * Everything that is written for a player goes through here, in one step or not at all, and only on top of what was read: when somebody
   * else was quicker, the answer is null and nothing has changed. save: the whole saved game, or part: what changes in it.
   */
  async function write(
    p,
    { save = null, part = {}, shown = null, log = p.log, own = [], gifts = [], last = null, snow = 0 },
  ) {
    const at = isoTime(now()),
      [r] = await sql`
      with a as (update accounts set save = coalesce(${save && JSON.stringify(save)}::jsonb, save || ${JSON.stringify(part)}::jsonb), shown = ${shown && JSON.stringify(shown)}::jsonb, rev = rev + 1 where uid = ${p.uid} and rev = ${p.rev}::int returning pid, rev),
        c as (insert into copies (pid, day, save) select x.pid, ${at.slice(0, 10)}::date, x.save from accounts x join a on a.pid = x.pid where x.save is not null on conflict do nothing returning 1),
        d as (delete from copies where pid in (select pid from a) and exists (select 1 from c) and day <= (select day from copies where pid = ${p.pid} order by day desc offset ${COPIES - 1}::int limit 1)),
        b as (insert into books (pid, log, last, at) select pid, ${log}::text, ${last && JSON.stringify(last)}::jsonb, ${at}::timestamptz from a where ${log}::text is not null and (${log}::text is distinct from ${p.log}::text or ${!!last}::boolean) on conflict (pid) do update set log = excluded.log, last = coalesce(excluded.last, books.last), at = excluded.at),
        o as (insert into owned (pid, item, n, how, at) select a.pid, x.item, x.n, x.how, ${at}::timestamptz from a, jsonb_to_recordset(${JSON.stringify(own)}::jsonb) as x(item text, n int, how text) on conflict (pid, item) do update set n = greatest(owned.n, excluded.n)),
        g as (update gifts set taken = ${at}::timestamptz where pid in (select pid from a) and id in (select value from jsonb_array_elements_text(${JSON.stringify(gifts)}::jsonb))),
        s as (update players set opened = true, snow = greatest(snow, ${snow}::int) where pid in (select pid from a) and ${!!log}::boolean and (not opened or snow < ${snow}::int))
      select rev from a`;
    return r ? r.rev : null;
  }
  /** Things in the list of what is owned that the log doesn't show. There are none, unless the rules were changed: then they stay all the same. */
  const more = (had, b) => had.map(o => o.item).filter(id => !b.own[id]);
  /** Writes down what settle() found, in the saved game too. */
  const keepSettled = (p, s, f) =>
    write(p, {
      log: s.log,
      own: things(f),
      gifts: s.gifts,
      snow: snowIn(s.log),
      part: p.has ? { packs: { ...asObject(p.save.packs), log: s.log } } : {},
    });
  /** The book of an account as it is now, with everything that was given. The answer is for the phone. ready: false for a player whose packs have no secret yet. */
  const look = pid =>
    untilDone(async () => {
      const [p, had] = await Promise.all([read(pid), sql`select item from owned where pid = ${pid}`]);
      if (!hasList || !p.luck) return { ready: !hasList, log: p.log ?? logText(asObject(p.save.packs).log), more: [] };
      const s = settle(p);
      if ((s.changed || s.gifts?.length) && (await keepSettled(p, s, s.f)) === null) return null;
      return { ready: true, log: s.log, more: more(had, (s.f || follow(p, s.log)).b) };
    });
  /**
   * Opens a pack, makes a card or takes something for stars. id: made up by the phone for this one tap, so asking again after a lost answer
   * doesn't open a second one. at: how many steps the phone thinks there were. jar: its last days, which may be newer than the saved game.
   * may: a promise that has to come true before anything is written.
   */
  async function act(pid, tap, may) {
    if (!isTap(tap)) throw badRequest();
    const { id, at, step: what, jar, rev } = tap;
    return untilDone(async () => {
      let [p] = await Promise.all([read(pid), may]);
      if (!p.has) return { ok: false, why: 'save' };
      if (!p.jar || !p.luck) {
        await box.deal(pid, '');
        p = await read(pid);
        if (!p.jar) return { ok: false, why: 'save' };
      }
      const s = settle(p),
        f = s.f || follow(p, s.log),
        { b } = f,
        n = packSteps(s.log).length,
        tell = o => ({ log: s.log, ...o });
      if (p.last?.id === id) return tell({ ok: true, rev: p.rev, near: false, got: p.last.got }); // the answer was lost, not the pack
      if (n !== at) {
        if (s.changed && (await keepSettled(p, s, f)) === null) return null;
        return tell({ ok: false, why: 'moved' });
      }
      const to = utcDay(now() + 2 * DAY_MS),
        days = joinJars(tidyJar(p.save.jar, { from: JARS, to }), tidyJar(jar, { from: JARS, to })),
        { old, C } = terms(p);
      if (!canStillBeDone(what)) return tell({ ok: false, why: 'closed' });
      // a game that was open since before today's packs
      if (isPackStep(what) && b.packs >= mostOpened({ at: p.since, levels: p.levels }, now()))
        return tell({ ok: false, why: 'wait' });
      const was = new Set(Object.keys(b.own)),
        r = takeStep(
          b,
          {
            ...C,
            most: believedTreats({ ...days, was: p.jar.was }, p.levels) - old.spent + old.back,
            free: freePacks(p.at),
          },
          what,
        );
      if (!r) return tell({ ok: false, why: 'short' });
      const items = r.got ? r.got.map(g => [g.item.id, g.fresh, g.back]) : [[r.made.id, true, 0]],
        log = s.log + what,
        fresh = new Set(items.map(g => g[0]));
      for (const g of fresh) if (!was.has(g)) f.how.set(g, r.got ? 'pack' : what[0] === '+' ? 'made' : 'stars');
      const next = await write(p, {
        log,
        own: s.changed ? things(f) : things(f, fresh),
        gifts: s.gifts || [],
        last: { id, got: items },
        snow: snowIn(log),
        part: {
          packs: { ...asObject(p.save.packs), log, of: packSeed(p, 0) },
          jar: { ...days, was: p.save.jar?.was ?? days.was },
        },
      });
      if (next === null) return null;
      return { ok: true, log, got: items, rev: next, near: rev === p.rev }; // near: this phone had the newest saved game, so it still has
    });
  }
  return { read, settle, write, things, snowIn, look, act };
}
