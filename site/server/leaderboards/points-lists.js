// The lists by points: of a week, and of all time. The database keeps the sums by itself, in the table weeks (see schema.sql).
import { IS_LISTED } from '../lib/sql-parts.js';
import { cutList, friendsList, isPublic, placeRows, ringWith, stepsAbove, withMe } from './places.js';

/** In the table weeks, the row of this day holds everything a player ever did. */
export const EVER = '1970-01-01';
const byPoints = (a, b) => b.points - a.points || a.at - b.at,
  isEven = (a, b) => a.points === b.points;

export function pointsLists({ sql, shared, top, all, each }) {
  /** For everybody: the first names, how many there are, and marks: how many are ahead of every hundredth player. */
  const leaders = monday =>
    shared(
      'points ' + monday,
      async () =>
        (
          await sql`
    with v as materialized (select w.pid, p.name, w.perfect, w.score as points, w.levels, extract(epoch from p.at)::float8 as at from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score > 0 and ${IS_LISTED})
    select (select coalesce(jsonb_agg(x), '[]') from (select * from v order by points desc, at limit ${top + 1}::int) x) as top, (select coalesce(jsonb_agg(jsonb_build_array(points, ahead) order by i), '[]') from (select points, rank() over w - 1 as ahead, row_number() over w as i from v window w as (order by points desc)) y where i % ${each}::int = 1) as marks, (select count(*)::int from v) as of`
        )[0],
    );
  /** The sums of these players, also of those with none. */
  const sumsOf = (pids, monday) =>
    sql`select p.pid, p.name, coalesce(w.perfect, 0) as perfect, coalesce(w.score, 0) as points, coalesce(w.levels, 0) as levels, extract(epoch from p.at)::float8 as at, p.odd is not null as held from jsonb_array_elements_text(${JSON.stringify(pids)}::jsonb) x join players p on p.pid = x.value join accounts a on a.pid = p.pid left join weeks w on w.pid = p.pid and w.monday = ${monday}::date`;
  /** How many have more points than somebody. Counted from the last mark that is ahead, so only a few are looked at. */
  async function ahead(monday, { pid, points }) {
    const { marks } = await leaders(monday);
    const at = stepsAbove(marks, points);
    if (!at) return 0;
    const [markPoints, markAhead] = marks[at - 1];
    return (
      markAhead +
      (
        await sql`select count(*)::int as n from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score > ${points}::int and w.score <= ${markPoints}::int and w.pid <> ${pid} and ${IS_LISTED}`
      )[0].n
    );
  }
  /** The ones right above and below somebody, with their places. */
  async function around(monday, me) {
    const [[up], [down]] = await Promise.all([
      sql`
      select w.pid, p.name, w.perfect, w.score as points, w.levels from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score >= ${me.points}::int and (w.score <> ${me.points}::int or p.at < (select at from players where pid = ${me.pid})) and w.pid <> ${me.pid} and ${IS_LISTED} order by w.score, p.at desc limit 1`,
      sql`
      select w.pid, p.name, w.perfect, w.score as points, w.levels from weeks w join players p on p.pid = w.pid where w.monday = ${monday}::date and w.score > 0 and w.score <= ${me.points}::int and (w.score <> ${me.points}::int or p.at >= (select at from players where pid = ${me.pid})) and w.pid <> ${me.pid} and ${IS_LISTED} order by w.score desc, p.at limit 1`,
    ]);
    return Promise.all(
      [up, down].filter(Boolean).map(async r => ({
        ...r,
        me: false,
        held: false,
        rank: r.points === me.points ? me.rank : (await ahead(monday, r)) + 1 + (r === down && !isPublic(me) ? 1 : 0),
      })),
    );
  }
  return {
    /**
     * The lists by points. Who has the same shares the place. monday: of the week, or EVER.
     * Rows: { rank, pid, name, perfect, points, levels, me, held }. near: when the player who looks is further down, the ones right above and below.
     * ring: only these players, also those with nothing yet. They come last and have no rank.
     */
    async points({ pid, monday, ring }) {
      if (ring) {
        const rows = (await sumsOf(ringWith(ring, pid), monday))
          .filter(r => isPublic(r) || r.pid === pid)
          .map(r => ({ ...r, me: r.pid === pid }));
        const placed = placeRows(
          rows.filter(r => r.points > 0),
          byPoints,
          isEven,
        );
        return {
          near: [],
          ...friendsList(
            placed,
            rows.filter(r => !r.points),
            all,
          ),
        };
      }
      const [crowd, [mine]] = await Promise.all([leaders(monday), pid ? sumsOf([pid], monday) : []]),
        me = mine?.points > 0 ? { ...mine, me: true } : null,
        rows = placeRows(withMe(crowd.top, pid, me), byPoints, isEven);
      let near = [];
      if (me && rows.indexOf(me) >= top) {
        me.rank = (await ahead(monday, me)) + 1;
        near = await around(monday, me);
      }
      return { near, ...cutList({ of: crowd.of, rows, me, top }) };
    },
    /** What somebody has done in all, and the place that gives. */
    async ever(pid) {
      const [[r]] = await Promise.all([sumsOf([pid], EVER), leaders(EVER)]);
      return r
        ? {
            perfect: r.perfect,
            points: r.points,
            rank: r.points ? (await ahead(EVER, r)) + 1 : 1 + (await leaders(EVER)).of,
          }
        : { perfect: 0, points: 0, rank: 0 };
    },
  };
}
