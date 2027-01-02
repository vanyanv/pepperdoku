// The leaderboards in the shape they had before "v=2" in the question: for older copies of the game, and in the answer to a finished daily.
import { DAY_MS } from '../../../game/lib/dates.js';
import { HELP_COSTS_MORE_FROM } from '../../../game/rules/calendar.js';
import { FIND, HINT, SLIP } from '../../../game/rules/points.js';
import { dayOfNumber, numberOfDay } from '../lib/iso-time.js';
import { Refuse } from '../lib/errors.js';

const ALL = 250;

export function oldAnswers({ sql, now, tops, favourites, thisWeek }) {
  const listed = async ({ rows, of }) => {
    const me = rows.find(r => r.me),
      named = rows.filter(r => r.name),
      fav = await favourites(named);
    return {
      rows: named.map(({ rank, pid, name, points, levels, me }) => ({
        rank,
        pid,
        name,
        points,
        levels,
        me,
        ...fav.get(name),
      })),
      me: me
        ? { rank: me.rank, points: me.points, levels: me.levels, named: !!me.name, ...(me.held && { held: true }) }
        : null,
      of,
    };
  };
  async function ranking(day, span, pid, ring = null) {
    if (span === 'all') return listed(await tops.best({ pid, ring }));
    const d = numberOfDay(day);
    if (!Number.isFinite(d) || Math.abs(d - now() / DAY_MS) > 4000) throw new Refuse('bad day');
    if (span === 'best') {
      const monday = thisWeek(d);
      return { ...(await listed(await tops.best({ pid, monday, ring }))), ends: (numberOfDay(monday) + 7) * DAY_MS };
    }
    const tell = (rows, of) => {
      const me = rows.find(r => r.me);
      return {
        rows: rows
          .filter(r => r.name)
          .map(({ rank, pid, name, days, total, helps, me }) => ({ rank, pid, name, days, total, helps, me })),
        me: me ? { rank: me.rank, total: me.total, named: !!me.name, ...(me.held && { held: true }) } : null,
        of,
      };
    };
    if (span === 'day' && !ring) {
      const l = await tops.day({ pid, day });
      return tell(
        l.rows.map(({ slips, ...r }) => ({ ...r, days: 1, helps: Math.round(slips / SLIP) })),
        l.of,
      );
    }
    const from = span !== 'day' ? tops.monday(d) : day,
      to = span !== 'day' ? dayOfNumber(numberOfDay(from) + 6) : day,
      rows = await sql`
      with t as (select s.pid, p.name, count(*)::int as days, sum(s.total)::int as total, round(sum(case when s.day >= ${HELP_COSTS_MORE_FROM}::date then ${HINT}::int * (s.misses + s.hints) + ${FIND}::int * s.finds else ${SLIP}::int * (s.misses + s.hints + s.finds) end) / 20000)::int as helps, max(s.at) as at, bool_or(s.odd is not null or p.odd = 'hidden') as held
                 from scores s join players p on p.pid = s.pid where s.day between ${from}::date and ${to}::date and (${ring}::jsonb is null or p.pid in (select value from jsonb_array_elements_text(${ring}::jsonb))) and (p.name is not null and s.odd is null and p.odd is distinct from 'hidden' or p.pid = ${pid}) group by s.pid, p.name),
           r as (select *, row_number() over (order by days desc, total, at)::int as rank, count(*) over ()::int as of from t)
      select rank, of, pid, name, days, total, helps, held, pid = ${pid} as me from r where rank <= ${ring ? ALL : 50}::int or pid = ${pid} order by rank`;
    return tell(rows, rows[0]?.of || 0);
  }
  return ranking;
}
