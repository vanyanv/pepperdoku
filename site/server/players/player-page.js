// What others see of a player: their page, and the card and the outfit next to their name.
import { SENT_NAME_MOST } from '../../../game/rules/limits.js';
import { TITLES, longest, titleOf } from '../../../game/rules/ranks.js';
import { Refuse, playerGone } from '../lib/errors.js';
import { LOOK, oneOf } from '../lib/sql-parts.js';
import { howSolved } from './scores.js';

/** tops: the leaderboards. box: chests() of this server. hasDuels: is 1v1 switched on? hidden: see friends/hidden-from.js. */
export function playerPages({ sql, tops, box, hasDuels, hidden }) {
  /** What others see of a player, see showcase() in chests.js. It is worked out when the game is saved and kept. Only when that is too long ago, the parts of the saved game it needs are read again. */
  async function renew(pid) {
    const [a] =
      await sql`select p.pid, p.levels, p.luck, p.old, p.steps, p.snow, p.kept, p.jar, a.rev, a.boss, (select jsonb_object_agg(k, a.save->k) from unnest(array['jar', 'packs', 'picks', 'cards', 'stars', 'daily', 'late', 'won', 'rushed', 'naps', 'rushBest', 'hide']) k) as save, extract(epoch from a.at)::float8 * 1000 as at, extract(epoch from p.at)::float8 * 1000 as since from players p join accounts a on a.pid = p.pid where p.pid = ${pid}`;
    if (!a) return {};
    let s;
    try {
      s = box.showcase(a);
    } catch {
      s = { ...box.showcase({ ...a, save: {} }) };
    } // one damaged save can't take the leaderboard down
    await sql`update accounts set shown = ${JSON.stringify(s)}::jsonb where pid = ${pid} and rev = ${a.rev}`;
    return s;
  }
  /** What others see of a player: friends more than strangers. The privacy page says exactly what, so it changes along with this. pid: who is looking. as: 'friend' or 'anybody', for a player who looks at their own page the way others do. */
  async function cardbook(name, pid = '', as = '') {
    if (typeof name !== 'string' || !name || name.length > SENT_NAME_MOST) throw new Refuse('bad name');
    const [a] =
      await sql`select p.pid, p.name, p.closed, case when p.odd is null then p.points else 0 end as points, p.levels, a.shown, exists (select 1 from friends f where f.state = 'yes' and (f.a = p.pid and f.b = ${pid} or f.a = ${pid} and f.b = p.pid)) as pals from players p join accounts a on a.pid = p.pid where p.name = ${name}`;
    if (!a || (await hidden.isHiddenFrom(pid, a.pid))) throw playerGone();
    const me = a.pid === pid,
      near = me ? as !== 'anybody' : a.pals,
      { own, shiny, fav, naps, rush, found, wear, card } = box.stale(a.shown, a.levels) ? await renew(a.pid) : a.shown;
    if (!near && a.closed) return { name: a.name, near, closed: true, ...(found && { wear }) };
    const [how, ever, days, [duel]] = await Promise.all([
      howSolved(sql, a.pid),
      a.points ? tops.ever(a.pid) : { perfect: 0, points: 0, rank: 0 },
      near ? sql`select day::text as day from scores where pid = ${a.pid} and odd is null` : [],
      // the 1v1s between these two, and who won the last five, the newest first
      !near || me || !hasDuels
        ? []
        : sql`select count(*) filter (where (won = 'a') = (a = ${pid}))::int as won, count(*) filter (where (won = 'a') <> (a = ${pid}))::int as lost, coalesce(to_jsonb((array_agg((won = 'a') = (a = ${pid}) order by at desc))[1:5]), '[]') as last from races where state = 'done' and won is not null and (a = ${pid} and b = ${a.pid} or a = ${a.pid} and b = ${pid})`,
    ]);
    if (!near)
      return {
        name: a.name,
        near,
        title: TITLES.indexOf(titleOf(Math.max(ever.perfect, how.perfect))),
        levels: a.levels,
        fav,
        ...(found && { wear, card: card.split(' ').slice(0, 3).join(' ') }),
      };
    return {
      near,
      how: { perfect: how.perfect },
      /* boards with mistakes or help are nobody else's business */ perfect: ever.perfect,
      rank: ever.rank,
      streak: longest(days.map(d => d.day)),
      naps,
      rush,
      name: a.name,
      points: ever.points,
      levels: a.levels,
      own,
      shiny,
      fav,
      ...(found && { found, wear, card }),
      ...(duel && { duel }),
    };
  }
  async function favourites(rows) {
    // the card next to each name, and what Pepper wears. Rows that come with `shown` and `levels` are not asked for again
    const all = rows.every(r => 'shown' in r)
      ? rows
      : await sql`select p.pid, p.name, p.levels, ${LOOK} as shown from players p join accounts a on a.pid = p.pid where p.name in ${oneOf(rows.map(r => r.name))}`;
    return new Map(
      await Promise.all(
        all.map(async a => {
          const { head, wear } = box.stale(a.shown, a.levels) ? await renew(a.pid) : a.shown;
          return [a.name, { ...(head && { fav: head }), ...(wear && { wear }) }];
        }),
      ),
    );
  }
  return { cardbook, favourites };
}
