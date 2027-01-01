// The leaderboards. What is the same for everybody, the first names and how the points are spread, is asked for once and kept for a
// few seconds. What is about the player who looks is always read fresh, so a level that was just finished counts at once.
import { DEAR, FIND, HINT, SLIP } from '../../game/points.js';
import { byRun } from '../../game/ladder.js';

/** In the table weeks, the row of this day holds everything a player ever did. */
export const EVER = '1970-01-01';
const FIRST = Date.UTC(2026, 0, 5) / 864e5; // a Monday

/** keep: for how many milliseconds the shared part may be shown again. top: how many names a list for everybody has, all: one of friends. */
export function lists({ sql, now = () => Date.now(), keep = 0, top = 50, all = 250, each: EACH = 100 }) {
  const kept = new Map();
  /** One answer for everybody who asks at the same time, and for a while after. */
  function shared(key, make) {
    const had = kept.get(key),
      t = now();
    if (had && (had.at === null ? t - had.from < 5000 : t - had.at < keep)) return had.j; // a question that is never answered is asked again after five seconds
    if (kept.size > 20) kept.clear();
    const one = { from: t, at: keep ? null : -Infinity, j: null };
    if (keep) kept.set(key, one);
    one.j = make().then(
      j => {
        one.at = now();
        return j;
      },
      e => {
        if (kept.get(key) === one) kept.delete(key);
        throw e;
      },
    );
    return one.j;
  }
  const by = {
    // the order of a list, and whether even points share a place
    all: { sort: (a, b) => b.points - a.points || b.levels - a.levels || a.at - b.at, share: false },
    week: { sort: (a, b) => b.points - a.points || a.levels - b.levels || a.at - b.at, share: true },
  };
  const crowd = monday =>
    shared(
      monday || 'all',
      async () =>
        (
          await (monday
            ? sql`
    with v as materialized (select w.pid, p.name, w.points, w.levels, extract(epoch from p.at)::float8 as at from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = w.pid))
    select (select coalesce(jsonb_agg(x), '[]') from (select * from v order by points desc, levels, at limit ${top + 1}::int) x) as top, (select coalesce(jsonb_agg(jsonb_build_array(points, n) order by points desc), '[]') from (select points, count(*)::int as n from v group by points) y) as spread`
            : sql`
    with v as materialized (select p.pid, p.name, p.points, p.levels, extract(epoch from p.at)::float8 as at from players p where p.points > 0 and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = p.pid))
    select (select coalesce(jsonb_agg(x), '[]') from (select * from v order by points desc, levels desc, at limit ${top + 1}::int) x) as top, (select coalesce(jsonb_agg(jsonb_build_array(points, n) order by points desc), '[]') from (select points, count(*)::int as n from v group by points) y) as spread`)
        )[0],
    ).then(({ top, spread }) => {
      let of = 0;
      const steps = spread.map(([points, n]) => {
        const s = [points, of];
        of += n;
        return s;
      });
      return { top, steps, of };
    }); // steps: for each number of points, how many have more
  /** How many have more points than this. */
  const above = ({ steps, of }, points) => {
    let a = 0,
      b = steps.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (steps[m][0] > points) a = m + 1;
      else b = m;
    }
    return a < steps.length ? steps[a][1] : of;
  };
  const ranked = (rows, { sort, share }) => {
    rows.sort(sort);
    rows.forEach((r, i) => {
      r.rank = share && i && rows[i - 1].points === r.points ? rows[i - 1].rank : i + 1;
    });
    return rows;
  };
  /** Rows of these players only, however few points they have. */
  const some = (pids, monday) => {
    const l = JSON.stringify(pids);
    return monday
      ? sql`
    select p.pid, p.name, coalesce(w.points, 0) as points, coalesce(w.levels, 0) as levels, extract(epoch from p.at)::float8 as at, p.odd is not null as held from jsonb_array_elements_text(${l}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid left join weeks w on w.pid = p.pid and w.monday = ${monday}::date`
      : sql`
    select p.pid, p.name, p.points, p.levels, extract(epoch from p.at)::float8 as at, p.odd is not null as held from jsonb_array_elements_text(${l}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid`;
  };
  const seen = r => r.name && !r.held;
  const leaders = monday =>
    shared(
      'points ' + monday,
      async () =>
        (
          await sql`
    with v as materialized (select w.pid, p.name, w.perfect, w.score as points, w.levels, extract(epoch from p.at)::float8 as at from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score > 0 and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = w.pid))
    select (select coalesce(jsonb_agg(x), '[]') from (select * from v order by points desc, at limit ${top + 1}::int) x) as top, (select coalesce(jsonb_agg(jsonb_build_array(points, ahead) order by i), '[]') from (select points, rank() over w - 1 as ahead, row_number() over w as i from v window w as (order by points desc)) y where i % ${EACH}::int = 1) as marks, (select count(*)::int from v) as of`
        )[0],
    ); // marks: how many are ahead of every hundredth player
  const tally = (pids, monday) =>
    sql`select p.pid, p.name, coalesce(w.perfect, 0) as perfect, coalesce(w.score, 0) as points, coalesce(w.levels, 0) as levels, extract(epoch from p.at)::float8 as at, p.odd is not null as held from jsonb_array_elements_text(${JSON.stringify(pids)}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid left join weeks w on w.pid = p.pid and w.monday = ${monday}::date`;
  const placed = rows => {
    rows.sort((a, b) => b.points - a.points || a.at - b.at);
    rows.forEach((r, i) => {
      const o = rows[i - 1];
      r.rank = o && o.points === r.points ? o.rank : i + 1;
    });
    return rows;
  };
  /** How many have more points than somebody. Counted from the last mark that is ahead, so only a few are looked at. */
  async function ahead(monday, { pid, points }) {
    const { marks } = await leaders(monday);
    let a = 0,
      b = marks.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (marks[m][0] > points) a = m + 1;
      else b = m;
    }
    if (!a) return 0;
    const [p, n] = marks[a - 1];
    return (
      n +
      (
        await sql`select count(*)::int as n from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score > ${points}::int and w.score <= ${p}::int and w.pid <> ${pid} and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = w.pid)`
      )[0].n
    );
  }
  /** The ones right above and below somebody, with their places. */
  async function around(monday, me) {
    const [[up], [down]] = await Promise.all([
      sql`
      select w.pid, p.name, w.perfect, w.score as points, w.levels from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score >= ${me.points}::int and (w.score <> ${me.points}::int or p.at < (select at from players where pid = ${me.pid})) and w.pid <> ${me.pid} and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = w.pid) order by w.score, p.at desc limit 1`,
      sql`
      select w.pid, p.name, w.perfect, w.score as points, w.levels from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score > 0 and w.score <= ${me.points}::int and (w.score <> ${me.points}::int or p.at >= (select at from players where pid = ${me.pid})) and w.pid <> ${me.pid} and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = w.pid) order by w.score desc, p.at limit 1`,
    ]);
    return Promise.all(
      [up, down]
        .filter(Boolean)
        .map(async r => ({
          ...r,
          me: false,
          held: false,
          rank: r.points === me.points ? me.rank : (await ahead(monday, r)) + 1 + (r === down && !seen(me) ? 1 : 0),
        })),
    );
  }
  const ordered = rows => {
    rows.sort((a, b) => byRun(a, b) || a.at - b.at);
    rows.forEach((r, i) => {
      const o = rows[i - 1];
      r.rank = o && !byRun(o, r) ? o.rank : i + 1;
    });
    return rows;
  };
  const slipsOf = (day, r) =>
    day >= DEAR ? HINT * (r.misses + r.hints) + FIND * r.finds : SLIP * (r.misses + r.hints + r.finds);
  return {
    /** The Monday of a day's week. n: the day as a number. */
    monday: n => new Date((n - ((((n - FIRST) % 7) + 7) % 7)) * 864e5).toISOString().slice(0, 10),
    /** monday: of the week, or nothing for all time. ring: only these players, and places are counted among them. Rows: { rank, pid, name, points, levels, me, held }. */
    async best({ pid, monday, ring }) {
      const order = by[monday ? 'week' : 'all'];
      if (ring) {
        const l = typeof ring === 'string' ? JSON.parse(ring) : ring,
          rows = ranked(
            (await some([...new Set([...l, pid])], monday)).filter(r => r.points > 0 && (seen(r) || r.pid === pid)),
            order,
          );
        return {
          of: rows.length,
          rows: rows.map(r => ({ ...r, me: r.pid === pid })).filter(r => r.rank <= all || r.me),
        };
      }
      const [c, mine] = await Promise.all([crowd(monday), pid ? some([pid], monday) : []]),
        me = mine[0]?.points > 0 ? { ...mine[0], me: true } : null;
      const rows = ranked(
          [...c.top.filter(r => r.pid !== pid).map(r => ({ ...r, me: false, held: false })), ...(me ? [me] : [])],
          order,
        ),
        at = rows.indexOf(me);
      if (me && at >= top) me.rank = Math.max(rows[at].rank, above(c, me.points) + 1); // the list ends before this place, so it is counted instead
      return { of: c.of + (me && !seen(me) ? 1 : 0), rows: rows.filter((r, i) => i < top || r === me) };
    },
    /**
     * The lists by points. Who has the same shares the place. monday: of the week, or EVER.
     * Rows: { rank, pid, name, perfect, points, levels, me, held }. near: when the player who looks is further down, the ones right above and below.
     * ring: only these players, also those with nothing yet. They come last and have no rank.
     */
    async points({ pid, monday, ring }) {
      if (ring) {
        const rows = (await tally([...new Set([...JSON.parse(ring), pid])], monday))
            .filter(r => seen(r) || r.pid === pid)
            .map(r => ({ ...r, me: r.pid === pid })),
          some = placed(rows.filter(r => r.points > 0));
        return {
          of: some.length,
          near: [],
          rows: [...some, ...rows.filter(r => !r.points).map(r => ({ ...r, rank: null }))].filter(
            (r, i) => i < all || r.me,
          ),
        };
      }
      const [c, [mine]] = await Promise.all([leaders(monday), pid ? tally([pid], monday) : []]),
        me = mine?.points > 0 ? { ...mine, me: true } : null;
      const rows = placed([
          ...c.top.filter(r => r.pid !== pid).map(r => ({ ...r, me: false, held: false })),
          ...(me ? [me] : []),
        ]),
        at = rows.indexOf(me);
      let near = [];
      if (me && at >= top) {
        me.rank = (await ahead(monday, me)) + 1;
        near = await around(monday, me);
      }
      return { of: c.of + (me && !seen(me) ? 1 : 0), near, rows: rows.filter((r, i) => i < top || r === me) };
    },
    /**
     * Hardcore: everybody's best run of a week, most boards first and of as many the shorter time. Whoever is even in both shares the place. ever: the most boards in one run, in any week.
     * Rows: { rank, pid, name, boards, ms, ever, me, held }. near and ring: as above.
     */
    async hard({ pid, monday, ring }) {
      if (ring) {
        const rows = (
          await sql`select p.pid, p.name, coalesce(h.boards, 0) as boards, coalesce(h.ms, 0) as ms, h.odd is not null or p.odd is not null as held, extract(epoch from coalesce(h.at, p.at))::float8 as at, coalesce((select max(boards) from hardcore e where e.pid = p.pid and e.odd is null), 0) as ever
          from jsonb_array_elements_text(${JSON.stringify([...new Set([...JSON.parse(ring), pid])])}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid left join lateral (select * from hardcore where pid = p.pid and monday = ${monday}::date and boards > 0 and (odd is null or pid = ${pid}) order by boards desc, ms limit 1) h on true`
        )
          .filter(r => seen(r) || r.pid === pid)
          .map(r => ({ ...r, me: r.pid === pid }));
        const some = ordered(rows.filter(r => r.boards));
        return {
          of: some.length,
          near: [],
          rows: [
            ...some,
            ...rows
              .filter(r => !r.boards)
              .sort((a, b) => b.ever - a.ever || a.at - b.at)
              .map(r => ({ ...r, rank: null })),
          ].filter((r, i) => i < all || r.me),
        };
      }
      const c = await shared(
        'hard ' + monday,
        async () =>
          (
            await sql`
        with v as materialized (select distinct on (h.pid) h.pid, p.name, h.boards, h.ms, extract(epoch from h.at)::float8 as at from hardcore h join players p on p.pid = h.pid where h.monday = ${monday}::date and h.boards > 0 and h.odd is null and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = h.pid) order by h.pid, h.boards desc, h.ms)
        select (select coalesce(jsonb_agg(x), '[]') from (select v.*, (select max(boards) from hardcore e where e.pid = v.pid and e.odd is null) as ever from v order by boards desc, ms, at limit ${top + 1}::int) x) as top, (select count(*)::int from v) as of`
          )[0],
      );
      const [mine] = pid
          ? await sql`select h.pid, p.name, h.boards, h.ms, extract(epoch from h.at)::float8 as at, h.odd is not null or p.odd is not null as held, (select max(boards) from hardcore e where e.pid = h.pid) as ever from hardcore h join players p on p.pid = h.pid where h.pid = ${pid} and h.monday = ${monday}::date and h.boards > 0 order by h.boards desc, h.ms limit 1`
          : [],
        me = mine && { ...mine, me: true };
      const rows = ordered([
          ...c.top.filter(r => r.pid !== pid).map(r => ({ ...r, me: false, held: false })),
          ...(me ? [me] : []),
        ]),
        at = rows.indexOf(me);
      let near = [];
      if (me && at >= top) {
        // the list ends before this place, so it is counted, together with the ones right above and below
        const l =
          await sql`with v as (select distinct on (h.pid) h.pid, p.name, h.boards, h.ms, extract(epoch from h.at)::float8 as at from hardcore h join players p on p.pid = h.pid where h.monday = ${monday}::date and h.boards > 0 and h.pid <> ${pid} and h.odd is null and p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = h.pid) order by h.pid, h.boards desc, h.ms),
          o as (select *, (boards > ${me.boards}::int or boards = ${me.boards}::int and ms < ${me.ms}::int) as up, rank() over (order by boards desc, ms)::int as rank from v)
          select 'up' as side, x.*, (select count(*)::int from o where up) as ahead from (select * from o where up order by boards, ms desc, at desc limit 1) x union all select 'down', x.*, (select count(*)::int from o where up) from (select * from o where not up order by boards desc, ms, at limit 1) x`;
        me.rank = (l[0]?.ahead ?? 0) + 1;
        near = await Promise.all(
          l.map(async ({ side, ahead, up, ...r }) => ({
            ...r,
            me: false,
            held: false,
            rank: side === 'down' && !(r.boards === me.boards && r.ms === me.ms) ? r.rank + 1 : r.rank,
            ever: (await sql`select max(boards) as m from hardcore where pid = ${r.pid} and odd is null`)[0].m,
          })),
        );
      }
      return { of: c.of + (me && !seen(me) ? 1 : 0), near, rows: rows.filter((r, i) => i < top || r === me) };
    },
    /** What somebody has done in all, and the place that gives. */
    async ever(pid) {
      const [[r]] = await Promise.all([tally([pid], EVER), leaders(EVER)]);
      return r
        ? {
            perfect: r.perfect,
            points: r.points,
            rank: r.points ? (await ahead(EVER, r)) + 1 : 1 + (await leaders(EVER)).of,
          }
        : { perfect: 0, points: 0, rank: 0 };
    },
    /** One day among friends, by time. Who hasn't played comes last, without a time and a rank. */
    async friends({ pid, day, ring }) {
      const rows = (
          await sql`select p.pid, p.name, s.total, s.misses, s.hints, s.finds, extract(epoch from coalesce(s.at, p.at))::float8 as at, s.odd is not null or p.odd is not distinct from 'hidden' as held, p.odd is not distinct from 'hidden' as gone from jsonb_array_elements_text(${JSON.stringify([...new Set([...JSON.parse(ring), pid])])}::jsonb) x join players p on p.pid = x.value left join scores s on s.pid = p.pid and s.day = ${day}::date`
        )
          .filter(r => r.pid === pid || (r.name && !r.gone))
          .map(r => ({
            ...r,
            me: r.pid === pid,
            ...(r.held && r.pid !== pid && { total: null, held: false }),
            slips: slipsOf(day, r),
          })),
        done = rows.filter(r => r.total != null).sort((a, b) => a.total - b.total || a.at - b.at);
      done.forEach((r, i) => {
        r.rank = i + 1;
      });
      return {
        of: done.length,
        rows: [
          ...done,
          ...rows
            .filter(r => r.total == null)
            .sort((a, b) => a.at - b.at)
            .map(r => ({ ...r, rank: null })),
        ].filter((r, i) => i < all || r.me),
      };
    },
    /** One day's list, by time. */
    async day({ pid, day }) {
      const slip = day >= DEAR ? HINT : SLIP,
        find = day >= DEAR ? FIND : SLIP;
      const get = only =>
        sql`select s.pid, p.name, s.total, extract(epoch from s.at)::float8 as at, ${slip}::int * (s.misses + s.hints) + ${find}::int * s.finds as slips, s.odd is not null or p.odd is not distinct from 'hidden' as held from scores s join players p on p.pid = s.pid where s.day = ${day}::date and s.pid = ${only}`;
      const c = await shared(
          'day ' + day,
          async () =>
            (
              await sql`select
        (select coalesce(jsonb_agg(x), '[]') from (select s.pid, p.name, s.total, extract(epoch from s.at)::float8 as at, ${slip}::int * (s.misses + s.hints) + ${find}::int * s.finds as slips from scores s join players p on p.pid = s.pid where s.day = ${day}::date and s.odd is null and p.name is not null and p.odd is distinct from 'hidden' order by s.total, s.at limit ${top + 1}::int) x) as top,
        (select count(*)::int from scores s join players p on p.pid = s.pid where s.day = ${day}::date and s.odd is null and p.name is not null and p.odd is distinct from 'hidden') as of`
            )[0],
        ),
        [mine] = pid ? await get(pid) : [];
      const me = mine && { ...mine, me: true },
        rows = [
          ...c.top.filter(r => r.pid !== pid).map(r => ({ ...r, me: false, held: false })),
          ...(me ? [me] : []),
        ].sort((a, b) => a.total - b.total || a.at - b.at);
      rows.forEach((r, i) => {
        r.rank = i + 1;
      });
      if (me && rows.indexOf(me) >= top)
        me.rank = Math.max(
          me.rank,
          (
            await sql`select count(*)::int + 1 as rank from scores s join players p on p.pid = s.pid where s.day = ${day}::date and (s.total, s.at) < (${me.total}::int, (select at from scores where pid = ${pid} and day = ${day}::date)) and s.pid <> ${pid} and s.odd is null and p.name is not null and p.odd is distinct from 'hidden'`
          )[0].rank,
        );
      return { of: Math.max(c.of, 0) + (me && !seen(me) ? 1 : 0), rows: rows.filter((r, i) => i < top || r === me) };
    },
  };
}
