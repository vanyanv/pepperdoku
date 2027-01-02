// Who could race right now.
import { CALM_MS } from '../../../game/rules/duel-timing.js';
import { DAY_MS } from '../../../game/lib/dates.js';
import { pairId } from '../lib/hash.js';
import { LOOK, RACERS_ARE_FRIENDS, friendOf } from '../lib/sql-parts.js';
import { RACE, racer, readTimes, wasMissed } from './duel-rules.js';

/** Who is awake: the one answer for the list, for Ready? and for the ask itself. An ask lasts longer than the list, so whoever was shown as awake can be asked. */
export const isAwake = (p, now, long = RACE.here) => !p.calm && !!p.here && now - new Date(p.here) < long;

/** Everybody this player is friends with. A question to the database, so wait for it. */
export const friendsOf =
  ({ sql, stamp }) =>
  pid =>
    sql`select p.pid, p.name, p.levels, p.here, p.calm > ${stamp()}::timestamptz as calm, ${LOOK} as shown from friends f join players p on p.pid = ${friendOf(pid)} left join accounts a on a.pid = p.pid where f.state = 'yes' and (f.a = ${pid} or f.b = ${pid})`;

/** running: the race somebody is in, see races.js. viewRace: see race-view.js. waiting: the runs that wait, see runs.js. */
export const awakeActions = ({ sql, now, stamp, salt, favourites, running, viewRace, waiting }) => ({
  /** Who could race now, whether somebody is asking, and the race this player is in. Asking this also says: I'm here. */
  async rivals({ account }) {
    const pid = racer(account),
      t = now(),
      gone = stamp(t - RACE.away),
      me =
        sql`update players set here = ${stamp()}::timestamptz where pid = ${pid} returning calm > ${stamp()}::timestamptz as calm, (select count(*)::int from friends f join players q on q.pid = f.a where f.b = ${pid} and f.state = 'asked' and q.name is not null) as asks`.then(
          ([p]) => p,
        );
    const [rows, [ask], asks, mine, { by, news, on }, busy] = await Promise.all([
        sql`select p.pid, p.name, p.levels, ${LOOK} as shown, p.here, p.calm > ${stamp()}::timestamptz as calm, coalesce(s.won, 0) as won, coalesce(s.lost, 0) as lost,
        exists (select 1 from races r where r.state = 'on' and (r.a = p.pid and r.seen_a > ${gone}::timestamptz or r.b = p.pid and r.seen_b > ${gone}::timestamptz)) or exists (select 1 from turns t where (t.a = p.pid and t.state = 'run' or t.b = p.pid and t.state = 'turn') and t.seen > ${gone}::timestamptz) as busy from friends f join players p on p.pid = ${friendOf(pid)} left join accounts a on a.pid = p.pid
        left join (select case when a = ${pid} then b else a end as pid, count(*) filter (where (won = 'a') = (a = ${pid}))::int as won, count(*) filter (where (won = 'a') <> (a = ${pid}))::int as lost from races where (a = ${pid} or b = ${pid}) and state = 'done' and won is not null group by 1) s on s.pid = p.pid
        where f.state = 'yes' and (f.a = ${pid} or f.b = ${pid}) and p.name is not null order by lower(p.name)`,
        sql`select r.*, true as pals, p.name as their_name, p.levels as their_levels, ${LOOK} as their_shown from races r join players p on p.pid = r.a left join accounts a on a.pid = p.pid where r.b = ${pid} and r.state = 'asked' and r.at > ${stamp(t - RACE.ask)}::timestamptz and ${RACERS_ARE_FRIENDS} order by r.at desc limit 1`,
        // the last thing between this player and each friend: their ask, or a race of the two. An ask that was a slip doesn't count, so it can't hide an earlier one that was missed
        sql`select distinct on (pid) * from (select case when a = ${pid} then b else a end as pid, b = ${pid} as to_me, at, state, why from races where (a = ${pid} or b = ${pid}) and at > ${stamp(t - DAY_MS)}::timestamptz and (b = ${pid} or state in ('on', 'done')) and (state <> 'no' or why is distinct from 'left' or extract(epoch from seen_a - at) * 1000 >= ${RACE.slip}::int)) r order by pid, at desc`,
        me,
        waiting(
          pid,
          me.then(p => !!p?.calm),
        ),
        running(pid),
      ]),
      look = await favourites(rows),
      missed = mine?.calm
        ? new Map()
        : new Map(
            asks
              .map(readTimes)
              .filter(last => last.to_me && wasMissed(last, t))
              .map(last => [last.pid, t - last.at]),
          ),
      nameOf = new Map(rows.map(p => [p.pid, p]));
    return {
      ok: true,
      calm: !!mine?.calm,
      asks: mine?.asks || 0, // who wants to be friends, so the game needs no question of its own for that
      on: busy || on,
      news: news
        .filter(n => nameOf.has(n.pid))
        .map(({ pid: them, ...n }) => ({ ...n, id: pairId(salt, pid, them), name: nameOf.get(them).name })),
      ask: ask ? await viewRace(readTimes(ask), 'b') : null,
      friends: rows.map(p => ({
        id: pairId(salt, pid, p.pid),
        name: p.name,
        awake: isAwake(p, now()),
        won: p.won,
        lost: p.lost,
        ...(p.busy && !p.calm && { busy: true }), // in a race with anybody. "awake" stays what it was, for pages that don't know this
        ...(missed.has(p.pid) && { wanted: missed.get(p.pid) }), // so many ms ago they asked, and this player didn't hear it
        ...by.get(p.pid),
        ...look.get(p.name),
      })),
    };
  },
  /** "No 1v1s today", and the way back. */
  async calm({ account, on }) {
    const pid = racer(account);
    await sql`update players set calm = ${on === true ? stamp(now() + CALM_MS) : null}::timestamptz where pid = ${pid}`;
    if (on === true) await sql`update races set state = 'no' where b = ${pid} and state = 'asked'`;
    return { ok: true, calm: on === true };
  },
});
