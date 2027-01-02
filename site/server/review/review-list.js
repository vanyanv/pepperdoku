// What the private page for looking after the leaderboard shows: who and what waits for a look, newest first.
import { DAY_MS } from '../../../game/lib/dates.js';
import { oneOf } from '../lib/sql-parts.js';
import { LOOK_AT } from './pace.js';
import { ENOUGH, PLAYS, signs } from './signs.js';

/** levels: every level's answer. depths: how deep each level's hardest step is. Returns the function that makes the list. */
export function reviewList({ sql, now, stamp, levels, depths }) {
  /** Reads how everybody's newest boards were played, and adds what stands out. Boards from before an approval are never read again. */
  async function read(players, all) {
    const ids = players.map(p => p.id),
      plays = await sql`select pid, lvl, ms, misses, hints, finds, way, away from (
        select x.*, row_number() over (partition by x.pid order by x.at desc) as k from (
          select pid, lvl, ms, misses, hints, finds, way, at, extract(epoch from at - opened)::float8 * 1000 - ms as away from solves
          union all select pid, null, ms, misses, hints, finds, way, at, null from scores where way is not null) x join players p on p.pid = x.pid
        where x.pid in ${oneOf(ids)} and x.at > coalesce(p.okay, 'epoch')) y where k <= ${PLAYS}::int`;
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
    // one question after another: they are heavy, and only one person ever asks
    const at = stamp(now()),
      all = await levels(),
      day = stamp(now() - DAY_MS);
    const players =
      await sql`select p.pid as id, p.name, p.points, p.levels, p.odd, coalesce(d.c, 0)::int as today from players p join accounts a on a.pid = p.pid left join (select pid, count(*) as c from solves where at > ${day}::timestamptz group by pid) d on d.pid = p.pid
      where p.odd is not null or p.levels > 0 or p.points > 0 order by (p.odd is not null and p.odd <> 'hidden') desc, (p.odd = 'hidden') desc nulls last, p.at desc limit 200`;
    const newest =
      await sql`select pid, lvl, ms from (select pid, lvl, ms, row_number() over (partition by pid order by at desc) as k from solves where pid in ${oneOf(players.map(p => p.id))}) x where k <= ${LOOK_AT}::int`;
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
  return list;
}
