// The lists of one day's puzzle, by time.
import { HELP_COSTS_MORE_FROM } from '../../../game/rules/calendar.js';
import { FIND, HINT, SLIP, penalty } from '../../../game/rules/points.js';
import { part } from '../lib/sql-parts.js';
import { cutList, friendsList, placeRows, ringWith, withMe } from './places.js';

const byTime = (a, b) => a.total - b.total || a.at - b.at;
/** Whose time everybody sees. For scores s and players p. */
const IS_SHOWN = part`s.odd is null and p.name is not null and p.odd is distinct from 'hidden'`;

export function dayLists({ sql, shared, top, all }) {
  return {
    /** One day among friends, by time. Who hasn't played comes last, without a time and a rank. */
    async friends({ pid, day, ring }) {
      const rows = (
        await sql`select p.pid, p.name, s.total, s.misses, s.hints, s.finds, extract(epoch from coalesce(s.at, p.at))::float8 as at, s.odd is not null or p.odd is not distinct from 'hidden' as held, p.odd is not distinct from 'hidden' as gone from jsonb_array_elements_text(${JSON.stringify(ringWith(ring, pid))}::jsonb) x join players p on p.pid = x.value left join scores s on s.pid = p.pid and s.day = ${day}::date`
      )
        .filter(r => r.pid === pid || (r.name && !r.gone))
        .map(r => ({
          ...r,
          me: r.pid === pid,
          ...(r.held && r.pid !== pid && { total: null, held: false }),
          slips: penalty(day, r),
        }));
      const done = placeRows(
        rows.filter(r => r.total != null),
        byTime,
      );
      return friendsList(
        done,
        rows.filter(r => r.total == null).sort((a, b) => a.at - b.at),
        all,
      );
    },
    /** One day's list, by time. */
    async day({ pid, day }) {
      const slip = day >= HELP_COSTS_MORE_FROM ? HINT : SLIP,
        find = day >= HELP_COSTS_MORE_FROM ? FIND : SLIP;
      const get = only =>
        sql`select s.pid, p.name, s.total, extract(epoch from s.at)::float8 as at, ${slip}::int * (s.misses + s.hints) + ${find}::int * s.finds as slips, s.odd is not null or p.odd is not distinct from 'hidden' as held from scores s join players p on p.pid = s.pid where s.day = ${day}::date and s.pid = ${only}`;
      const crowd = await shared(
          'day ' + day,
          async () =>
            (
              await sql`select
        (select coalesce(jsonb_agg(x), '[]') from (select s.pid, p.name, s.total, extract(epoch from s.at)::float8 as at, ${slip}::int * (s.misses + s.hints) + ${find}::int * s.finds as slips from scores s join players p on p.pid = s.pid where s.day = ${day}::date and ${IS_SHOWN} order by s.total, s.at limit ${top + 1}::int) x) as top,
        (select count(*)::int from scores s join players p on p.pid = s.pid where s.day = ${day}::date and ${IS_SHOWN}) as of`
            )[0],
        ),
        [mine] = pid ? await get(pid) : [],
        me = mine && { ...mine, me: true },
        rows = placeRows(withMe(crowd.top, pid, me), byTime);
      if (me && rows.indexOf(me) >= top)
        me.rank = Math.max(
          me.rank,
          (
            await sql`select count(*)::int + 1 as rank from scores s join players p on p.pid = s.pid where s.day = ${day}::date and (s.total, s.at) < (${me.total}::int, (select at from scores where pid = ${pid} and day = ${day}::date)) and s.pid <> ${pid} and ${IS_SHOWN}`
          )[0].rank,
        );
      return cutList({ of: crowd.of, rows, me, top });
    },
  };
}
