// What a player with an account owns: cards, outfits, and the packs they came from. It is written down here and only here; a phone
// just has a copy. books.log is every pack, card and wish in order, and only gets longer. owned has one row for each thing, for good.
//
// To give somebody something, for a purchase or as a present, add a row to gifts (its id is the order's, so it can't count twice):
//   insert into gifts (id, pid, item, why) values ('order-123', '<players.pid>', 'galaxy', 'bought');
// The next time that player's game asks for anything, the thing is theirs, on every device.
import {
  OLD,
  believed,
  collection,
  empty,
  freePacks,
  giftStep,
  isPack,
  joinJars,
  packOf,
  packSteps,
  step,
  stillDone,
  tidyJar,
} from '../../game/rules/packs.js';
import { inChristmasSeason, packSeed, room } from './chests.js';
import { DAY, Refuse } from './shared.js';

const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
  text = v => (typeof v === 'string' ? packSteps(v).join('') : '');
/** No jar is older than this day. */
export const JARS = '2026-12-01';
/** So many older saved games stay, one a day. */
const COPIES = 7;
const snowy = s => s.length === 1 && !!OLD[packOf(s)]?.season;

/** Two saved games of one player, the best of both: nothing that was reached is ever taken back. */
export function better(was, now) {
  const a = obj(was),
    b = obj(now),
    out = { ...a, ...b },
    num = v => (Number.isFinite(v) ? v : 0),
    join = (f, pick) => {
      if (f in a) {
        const o = { ...obj(b[f]) };
        for (const [k, v] of Object.entries(obj(a[f]))) o[k] = k in o ? pick(v, o[k]) : v;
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
  if (text(obj(a.cards).log).length > text(obj(b.cards).log).length) out.cards = a.cards;
  return out;
}

/** box: chests() of the same server. */
export function books({ sql, now, list, box }) {
  const stamp = (t = now()) => new Date(t).toISOString(),
    byId = new Map(list.map(t => [t.id, t])),
    has = list.length > 0;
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
    if (!p) throw new Refuse('signed out', 401);
    return p;
  }
  const terms = p => {
    const old = box.shown(p, Infinity);
    return {
      old,
      C: { list, seed: '', from: 0, keys: k => packSeed(p, k), most: Infinity, free: Infinity },
      had: [...Object.keys(old.own), ...Object.keys(old.shiny)],
    };
  };
  /** Follows a log as far as it can be, and tells where each thing came from. Treats are not looked at: whatever was opened stays. */
  function follow(p, log) {
    const { C, had } = terms(p),
      b = empty(had),
      how = new Map(had.map(id => [id, 'chest'])),
      most = room({ at: p.since, levels: p.levels }, now()),
      done = [];
    for (const s of packSteps(log)) {
      if (isPack(s) && b.packs >= most) break;
      const r = step(b, C, s);
      if (!r) break;
      done.push(s);
      for (const t of r.got ? r.got.map(g => g.item) : [r.made || r.given])
        if (!how.has(t.id)) how.set(t.id, r.got ? 'pack' : r.given ? 'gift' : s[0] === '+' ? 'made' : 'stars');
    }
    return { b, how, log: done.join('') };
  }
  /** What the book has to say now: with the packs of a phone from before the server opened them, and with what was given. said: { log, of } from the phone. */
  function settle(p, said) {
    if (!has || !p.luck) return { log: p.log ?? null, changed: false };
    const plain = l => l.split('=')[0],
      mine = plain(text(obj(p.save.packs).log)),
      theirs = said && (!said.of || (p.luck && said.of === packSeed(p, 0))) ? text(said.log) : '';
    let log = p.log ?? mine;
    if (theirs.startsWith(log)) log += plain(theirs.slice(log.length));
    else if (p.log == null && packSteps(plain(theirs)).length > packSteps(log).length) log = plain(theirs);
    const gifts = p.gifts || [];
    if (log === (p.log ?? '') && !gifts.length) return { log, changed: false };
    for (const g of gifts) if (byId.has(g.item)) log += giftStep(list, byId.get(g.item));
    const f = follow(p, log);
    return {
      log: f.log,
      f,
      gifts: gifts.filter(g => byId.has(g.item)).map(g => g.id),
      changed: f.log !== (p.log ?? ''),
    };
  }
  const things = ({ b, how }, only) =>
    Object.entries(b.own)
      .filter(([id]) => !only || only.has(id))
      .map(([item, n]) => ({ item, n, how: how.get(item) || 'pack' }));
  /**
   * Everything that is written for a player goes through here, in one step or not at all, and only on top of what was read: when somebody
   * else was quicker, the answer is null and nothing has changed. save: the whole saved game, or part: what changes in it.
   */
  async function write(
    p,
    { save = null, part = {}, shown = null, log = p.log, own = [], gifts = [], last = null, snow = 0 },
  ) {
    const at = stamp(),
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
  /** The place of the last pack that is only sold for a while, as long as those are sold. */
  const snowIn = log => {
    const l = packSteps(log);
    if (!inChristmasSeason(stamp().slice(0, 10))) return 0;
    for (let i = l.length; i > 0; i--) if (snowy(l[i - 1])) return i;
    return 0;
  };
  const busy = () => {
    throw new Refuse('busy', 503);
  };
  const again = async fn => {
    for (let i = 0; i < 5; i++) {
      const r = await fn();
      if (r) return r;
    }
    return busy();
  };
  /** Things in the list of what is owned that the log doesn't show. There are none, unless the rules were changed: then they stay all the same. */
  const more = (had, b) => had.map(o => o.item).filter(id => !b.own[id]);
  return {
    read,
    settle,
    write,
    things,
    snowIn,
    better,
    /** The book of an account as it is now, with everything that was given. The answer is for the phone. ready: false for a player whose packs have no secret yet. */
    look: pid =>
      again(async () => {
        const [p, had] = await Promise.all([read(pid), sql`select item from owned where pid = ${pid}`]);
        if (!has || !p.luck) return { ready: !has, log: p.log ?? text(obj(p.save.packs).log), more: [] };
        const s = settle(p);
        if (s.changed || s.gifts?.length) {
          if (
            (await write(p, {
              log: s.log,
              own: things(s.f),
              gifts: s.gifts,
              snow: snowIn(s.log),
              part: p.has ? { packs: { ...obj(p.save.packs), log: s.log } } : {},
            })) === null
          )
            return null;
        }
        return { ready: true, log: s.log, more: more(had, (s.f || follow(p, s.log)).b) };
      }),
    /**
     * Opens a pack, makes a card or takes something for stars. id: made up by the phone for this one tap, so asking again after a lost answer
     * doesn't open a second one. at: how many steps the phone thinks there were. jar: its last days, which may be newer than the saved game.
     * may: a promise that has to come true before anything is written.
     */
    async act(pid, { id, at, step: what, jar, rev }, may) {
      if (
        typeof id !== 'string' ||
        !/^[0-9a-f]{16}$/.test(id) ||
        !Number.isInteger(at) ||
        at < 0 ||
        typeof what !== 'string' ||
        what[0] === '=' ||
        packSteps(what).join() !== what ||
        !what
      )
        throw new Refuse('bad request');
      return again(async () => {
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
          if (
            s.changed &&
            (await write(p, {
              log: s.log,
              own: things(f),
              gifts: s.gifts,
              snow: snowIn(s.log),
              part: { packs: { ...obj(p.save.packs), log: s.log } },
            })) === null
          )
            return null;
          return tell({ ok: false, why: 'moved' });
        }
        const to = stamp(now() + 2 * DAY).slice(0, 10),
          days = joinJars(tidyJar(p.save.jar, { from: JARS, to }), tidyJar(jar, { from: JARS, to })),
          { old, C } = terms(p);
        if (!stillDone(what)) return tell({ ok: false, why: 'closed' });
        /* a game that was open since before today's packs */ if (isPack(what)) {
          if (b.packs >= room({ at: p.since, levels: p.levels }, now())) return tell({ ok: false, why: 'wait' });
        }
        const was = new Set(Object.keys(b.own)),
          r = step(
            b,
            {
              ...C,
              most: believed({ ...days, was: p.jar.was }, p.levels) - old.spent + old.back,
              free: freePacks(p.at),
            },
            what,
          );
        if (!r) return tell({ ok: false, why: 'short' });
        const items = r.got ? r.got.map(g => [g.item.id, g.fresh, g.back]) : [[r.made.id, true, 0]],
          log = s.log + what,
          new_ = new Set(items.map(g => g[0]));
        for (const g of new_) if (!was.has(g)) f.how.set(g, r.got ? 'pack' : what[0] === '+' ? 'made' : 'stars');
        const next = await write(p, {
          log,
          own: s.changed ? things(f) : things(f, new_),
          gifts: s.gifts || [],
          last: { id, got: items },
          snow: snowIn(log),
          part: {
            packs: { ...obj(p.save.packs), log, of: packSeed(p, 0) },
            jar: { ...days, was: p.save.jar?.was ?? days.was },
          },
        });
        if (next === null) return null;
        return { ok: true, log, got: items, rev: next, near: rev === p.rev }; // near: this phone had the newest saved game, so it still has
      });
    },
  };
}
