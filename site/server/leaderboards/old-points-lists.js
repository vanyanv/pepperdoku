// The lists as they were before "v=2" in the question. Today's game never asks for them, but older copies of the iPhone app and tabs that stayed open may.
// When MIN_APP turns all of those away, this file can go, and with it most of old-answers.js.
import { IS_LISTED } from '../lib/sql-parts.js';
import { cutList, isPublic, placeRows, ringWith, stepsAbove, withMe } from './places.js';

const isEven = (a, b) => a.points === b.points;
/** The order of a list, and whether even points share a place. */
const ORDERS = {
  all: [(a, b) => b.points - a.points || b.levels - a.levels || a.at - b.at],
  week: [(a, b) => b.points - a.points || a.levels - b.levels || a.at - b.at, isEven],
};

export function oldPointsLists({ sql, shared, top, all }) {
  /** For everybody: the first names, how many there are, and steps: for each number of points, how many have more. */
  const leaders = monday =>
    shared(
      monday || 'all',
      async () =>
        (
          await (monday
            ? sql`
    with v as materialized (select w.pid, p.name, w.points, w.levels, extract(epoch from p.at)::float8 as at from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and ${IS_LISTED})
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
    });
  /** Rows of these players only, however few points they have. */
  const some = (pids, monday) => {
    const l = JSON.stringify(pids);
    return monday
      ? sql`
    select p.pid, p.name, coalesce(w.points, 0) as points, coalesce(w.levels, 0) as levels, extract(epoch from p.at)::float8 as at, p.odd is not null as held from jsonb_array_elements_text(${l}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid left join weeks w on w.pid = p.pid and w.monday = ${monday}::date`
      : sql`
    select p.pid, p.name, p.points, p.levels, extract(epoch from p.at)::float8 as at, p.odd is not null as held from jsonb_array_elements_text(${l}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid`;
  };
  return {
    /** monday: of the week, or nothing for all time. ring: only these players, and places are counted among them. Rows: { rank, pid, name, points, levels, me, held }. */
    async best({ pid, monday, ring }) {
      const order = ORDERS[monday ? 'week' : 'all'];
      if (ring) {
        const rows = placeRows(
          (await some(ringWith(ring, pid), monday)).filter(r => r.points > 0 && (isPublic(r) || r.pid === pid)),
          ...order,
        );
        return {
          of: rows.length,
          rows: rows.map(r => ({ ...r, me: r.pid === pid })).filter(r => r.rank <= all || r.me),
        };
      }
      const [crowd, mine] = await Promise.all([leaders(monday), pid ? some([pid], monday) : []]),
        me = mine[0]?.points > 0 ? { ...mine[0], me: true } : null,
        rows = placeRows(withMe(crowd.top, pid, me), ...order);
      if (me && rows.indexOf(me) >= top) {
        // the list ends before this place, so it is counted instead
        const ahead = crowd.steps[stepsAbove(crowd.steps, me.points)]?.[1] ?? crowd.of;
        me.rank = Math.max(me.rank, ahead + 1);
      }
      return cutList({ of: crowd.of, rows, me, top });
    },
  };
}
