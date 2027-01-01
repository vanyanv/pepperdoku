// Looking after the leaderboard: which overall scores wait for a look, and the private page where they are let in or taken off.
import { DAY, Refuse, lasting, lookOf, mark, tally } from './shared.js';
import { ENOUGH, PLAYS, signs } from './signs.js';

const LOOK = 30; // levels it takes to see a pace
/** Does a row of levels look like a person played it? Each: { ms, n } with n the board's size. Returns why not, or null. */
export function pace(list) {
  if (list.length < LOOK) return null;
  const per = list.map(v => v.ms / v.n).sort((a, b) => a - b),
    mean = per.reduce((a, b) => a + b, 0) / per.length;
  if (per[per.length >> 1] < 1200) return 'fast'; // half of them quicker than anybody reads a board
  if (Math.sqrt(per.reduce((a, b) => a + (b - mean) ** 2, 0) / per.length) < mean * 0.15) return 'even'; // people speed up and slow down
  return null;
}

export function review({ sql, levels, now, depths = [], salt = '' }) {
  const stamp = t => new Date(t).toISOString();
  /** Looks at a player's newest levels and holds the overall score when they look scripted. Levels from before an approval are never looked at again. */
  async function check(pid) {
    const all = await levels(),
      rows =
        await sql`select s.lvl, s.ms from solves s join players p on p.pid = s.pid where s.pid = ${pid} and p.odd is null and s.at > coalesce(p.okay, 'epoch') order by s.at desc, s.lvl desc limit ${LOOK}::int`;
    const why = pace(rows.map(r => ({ ms: r.ms, n: all[r.lvl]?.length || 8 })));
    if (why) await sql`update players set odd = ${why} where pid = ${pid} and odd is null`;
    return why;
  }
  const only = account => {
    if (!account?.boss) throw new Refuse('bad request');
  }; // nobody else learns that the page exists
  /** Reads how everybody's newest boards were played, and adds what stands out. Boards from before an approval are never read again. */
  async function read(players, all) {
    const ids = JSON.stringify(players.map(p => p.id)),
      plays = await sql`select pid, lvl, ms, misses, hints, finds, way, away from (
        select x.*, row_number() over (partition by x.pid order by x.at desc) as k from (
          select pid, lvl, ms, misses, hints, finds, way, at, extract(epoch from at - opened)::float8 * 1000 - ms as away from solves
          union all select pid, null, ms, misses, hints, finds, way, at, null from scores where way is not null) x join players p on p.pid = x.pid
        where x.pid in (select value from jsonb_array_elements_text(${ids}::jsonb)) and x.at > coalesce(p.okay, 'epoch')) y where k <= ${PLAYS}::int`;
    for (const p of players) {
      const r = signs(
        plays
          .filter(s => s.pid === p.id)
          .map(s => ({
            ms: s.ms,
            n: s.way?.length || all[s.lvl]?.length || 8,
            slips: (s.misses || 0) + (s.hints || 0) + (s.finds || 0),
            misses: s.misses,
            finds: s.finds,
            away: s.away,
            way: s.way,
            depth: depths[s.lvl],
          })),
      );
      p.signs = r.signs;
      p.read = r.read;
      p.more = Math.max(0, ENOUGH - r.read);
    }
  }
  async function list() {
    const at = stamp(now()),
      all = await levels(),
      day = stamp(now() - DAY);
    const players =
      await sql`select p.pid as id, p.name, p.points, p.levels, p.odd, coalesce(d.c, 0)::int as today from players p join accounts a on a.pid = p.pid left join (select pid, count(*) as c from solves where at > ${day}::timestamptz group by pid) d on d.pid = p.pid
      where p.odd is not null or p.levels > 0 or p.points > 0 order by (p.odd is not null and p.odd <> 'hidden') desc, (p.odd = 'hidden') desc nulls last, p.at desc limit 200`;
    const newest =
      await sql`select pid, lvl, ms from (select pid, lvl, ms, row_number() over (partition by pid order by at desc) as k from solves where pid in (select value from jsonb_array_elements_text(${JSON.stringify(players.map(p => p.id))}::jsonb))) x where k <= ${LOOK}::int`;
    for (const p of players) {
      const per = newest
        .filter(s => s.pid === p.id)
        .map(s => s.ms)
        .sort((a, b) => a - b);
      p.typical = per[per.length >> 1] || 0;
      p.size = Math.max(0, ...newest.filter(s => s.pid === p.id).map(s => all[s.lvl]?.length || 0));
    }
    await read(players, all);
    const times =
      await sql`select s.pid as id, p.name, s.day::text as day, s.ms, s.total, s.misses, s.hints, s.finds, s.odd from scores s join players p on p.pid = s.pid join accounts a on a.pid = s.pid where s.odd is not null order by (s.odd = 'hidden'), s.day desc limit 100`;
    // what players reported and nobody has looked at yet. names, others: how many for each reason. was: reported nicknames the player no longer has
    const reports =
      await sql`select r.pid as id, p.name, p.odd, count(*)::int as total, count(*) filter (where r.what = 'name')::int as names, count(*) filter (where r.what <> 'name')::int as others, coalesce(jsonb_agg(distinct r.name) filter (where r.name is distinct from p.name), '[]') as was, max(r.at) as last
      from reports r join players p on p.pid = r.pid where not r.done group by r.pid, p.name, p.odd order by count(*) filter (where exists (select 1 from accounts a where a.pid = r.by)) desc, total desc, last desc limit 100`;
    const troubles =
      await sql`select t.id, p.name, t.what, t.about, t.text, t.at from troubles t left join players p on p.pid = t.pid order by t.at desc limit 100`;
    const runs =
      await sql`select h.pid as id, h.id as run, p.name, h.monday::text as day, h.boards, h.ms, h.odd from hardcore h join players p on p.pid = h.pid join accounts a on a.pid = h.pid where h.odd is not null and h.boards > 0 order by (h.odd = 'hidden'), h.at desc limit 100`; // hardcore
    return { ok: true, at, players, times, runs, reports, troubles };
  }
  return {
    check,
    async list({ account }) {
      only(account);
      return list();
    },
    /** act: 'done' throws away a note about the game. 'ok' lets a score in, 'hide' takes it off, 'name' takes the nickname away for good, 'seen' only settles the reports. With a day it is about that day's time, with a run about that hardcore run, without either about the player.
     *  seen: when the list on the screen was made. A report that came in later is still to be read. */
    async act({ account, id, act, day, run, seen, name }) {
      // name: the nickname on the screen, so a new one is never taken away for the old one
      only(account);
      if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) throw new Refuse('bad request');
      if (seen != null && (typeof seen !== 'string' || !(Date.parse(seen) > 0))) throw new Refuse('bad request');
      if (act === 'done') {
        await sql`delete from troubles where id = ${id}`;
        return list();
      }
      if (run != null) {
        if (typeof run !== 'string' || !['ok', 'hide'].includes(act)) throw new Refuse('bad request');
        await sql`update hardcore set odd = ${act === 'ok' ? null : 'hidden'} where pid = ${id} and id = ${run}`;
        return list();
      }
      if (day != null) {
        if (!/^\d{4}-\d\d-\d\d$/.test(day) || !['ok', 'hide'].includes(act)) throw new Refuse('bad request');
        await sql`update scores set odd = ${act === 'ok' ? null : 'hidden'} where pid = ${id} and day::text = ${day}`;
        await tally(sql, id);
      } else if (act === 'ok')
        await sql`update players set odd = null, okay = ${stamp(now())}::timestamptz where pid = ${id}`;
      else if (act === 'hide') await sql`update players set odd = 'hidden' where pid = ${id}`;
      else if (act === 'name') {
        const [p] = await sql`select name from players where pid = ${id}`,
          changed = () => {
            throw new Refuse('That player has just picked another name. Please look again.', 409);
          };
        if (typeof name === 'string' && name !== (p?.name ?? '')) changed();
        if (
          p?.name &&
          !(
            await sql`update players set name = null, barred = barred || to_jsonb(${lookOf(p.name)}::text) where pid = ${id} and name = ${p.name} returning 1 as ok`
          ).length
        )
          changed();
        const was = [
          ...new Set(
            (
              await sql`select name from reports where pid = ${id} and what = 'name' and not done and at <= ${stamp(seen ? Date.parse(seen) : now())}::timestamptz`
            ).map(r => lookOf(r.name)),
          ),
        ];
        if (was.length)
          await sql`update players set barred = barred || coalesce((select jsonb_agg(value) from jsonb_array_elements(${JSON.stringify(was)}::jsonb) where not barred @> value), '[]') where pid = ${id}`;
        const looks = [...new Set([...was, ...(p?.name ? [lookOf(p.name)] : [])])],
          [a] = looks.length ? await sql`select email from accounts where pid = ${id}` : [];
        if (a)
          await mark(
            sql,
            now(),
            looks.map(l => lasting(salt, a.email, 'barred', l)),
          );
      } // the reported names from before go too. None of them comes back with another account of the same mailbox
      else if (act !== 'seen') throw new Refuse('bad request');
      if (day == null && act !== 'ok')
        await sql`update reports set done = true where pid = ${id} and at <= ${stamp(seen ? Date.parse(seen) : now())}::timestamptz`;
      return list();
    },
  };
}
