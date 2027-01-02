// Hardcore's list of a week.
import { byRun } from '../../../game/rules/hardcore-ladder.js';
import { IS_LISTED_HARDCORE } from '../lib/sql-parts.js';
import { cutList, friendsList, isPublic, placeRows, ringWith, withMe } from './places.js';

const byRunThenTime = (a, b) => byRun(a, b) || a.at - b.at,
  isEven = (a, b) => !byRun(a, b);

export function hardcoreLists({ sql, shared, top, all }) {
  /** For everybody: the first names and how many there are. */
  const leaders = monday =>
    shared(
      'hard ' + monday,
      async () =>
        (
          await sql`
        with v as materialized (select distinct on (h.pid) h.pid, p.name, h.boards, h.ms, extract(epoch from h.at)::float8 as at from hardcore h join players p on p.pid = h.pid where h.monday = ${monday}::date and h.boards > 0 and h.odd is null and ${IS_LISTED_HARDCORE} order by h.pid, h.boards desc, h.ms)
        select (select coalesce(jsonb_agg(x), '[]') from (select v.*, (select max(boards) from hardcore e where e.pid = v.pid and e.odd is null) as ever from v order by boards desc, ms, at limit ${top + 1}::int) x) as top, (select count(*)::int from v) as of`
        )[0],
    );
  /** Where somebody further down stands: counted, together with the ones right above and below. */
  async function findPlace(monday, pid, me) {
    const found =
      await sql`with v as (select distinct on (h.pid) h.pid, p.name, h.boards, h.ms, extract(epoch from h.at)::float8 as at from hardcore h join players p on p.pid = h.pid where h.monday = ${monday}::date and h.boards > 0 and h.pid <> ${pid} and h.odd is null and ${IS_LISTED_HARDCORE} order by h.pid, h.boards desc, h.ms),
          o as (select *, (boards > ${me.boards}::int or boards = ${me.boards}::int and ms < ${me.ms}::int) as up, rank() over (order by boards desc, ms)::int as rank from v)
          select 'up' as side, x.*, (select count(*)::int from o where up) as ahead from (select * from o where up order by boards, ms desc, at desc limit 1) x union all select 'down', x.*, (select count(*)::int from o where up) from (select * from o where not up order by boards desc, ms, at limit 1) x`;
    const near = await Promise.all(
      found.map(async ({ side, ahead, up, ...r }) => ({
        ...r,
        me: false,
        held: false,
        rank: side === 'down' && !(r.boards === me.boards && r.ms === me.ms) ? r.rank + 1 : r.rank,
        ever: (await sql`select max(boards) as m from hardcore where pid = ${r.pid} and odd is null`)[0].m,
      })),
    );
    return { rank: (found[0]?.ahead ?? 0) + 1, near };
  }
  return {
    /**
     * Hardcore: everybody's best run of a week, most boards first and of as many the shorter time. Whoever is even in both shares the place. ever: the most boards in one run, in any week.
     * Rows: { rank, pid, name, boards, ms, ever, me, held }. near and ring: as above.
     */
    async hard({ pid, monday, ring }) {
      if (ring) {
        const rows = (
          await sql`select p.pid, p.name, coalesce(h.boards, 0) as boards, coalesce(h.ms, 0) as ms, h.odd is not null or p.odd is not null as held, extract(epoch from coalesce(h.at, p.at))::float8 as at, coalesce((select max(boards) from hardcore e where e.pid = p.pid and e.odd is null), 0) as ever
          from jsonb_array_elements_text(${JSON.stringify(ringWith(ring, pid))}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid left join lateral (select * from hardcore where pid = p.pid and monday = ${monday}::date and boards > 0 and (odd is null or pid = ${pid}) order by boards desc, ms limit 1) h on true`
        )
          .filter(r => isPublic(r) || r.pid === pid)
          .map(r => ({ ...r, me: r.pid === pid }));
        const placed = placeRows(
          rows.filter(r => r.boards),
          byRunThenTime,
          isEven,
        );
        return {
          near: [],
          ...friendsList(
            placed,
            rows.filter(r => !r.boards).sort((a, b) => b.ever - a.ever || a.at - b.at),
            all,
          ),
        };
      }
      const crowd = await leaders(monday);
      const [mine] = pid
          ? await sql`select h.pid, p.name, h.boards, h.ms, extract(epoch from h.at)::float8 as at, h.odd is not null or p.odd is not null as held, (select max(boards) from hardcore e where e.pid = h.pid) as ever from hardcore h join players p on p.pid = h.pid where h.pid = ${pid} and h.monday = ${monday}::date and h.boards > 0 order by h.boards desc, h.ms limit 1`
          : [],
        me = mine && { ...mine, me: true },
        rows = placeRows(withMe(crowd.top, pid, me), byRunThenTime, isEven);
      let near = [];
      if (me && rows.indexOf(me) >= top) {
        const place = await findPlace(monday, pid, me);
        me.rank = place.rank;
        near = place.near;
      }
      return { near, ...cutList({ of: crowd.of, rows, me, top }) };
    },
  };
}
