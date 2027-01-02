// 1v1 against somebody who is asleep. One races first, alone, on one board. The other gets the same board when they're back and races that run:
// it comes back guess by guess, as it was made. Whoever took less time has won. For the page both halves look like a race of one round, so they
// answer in the same shape (race-view.js). The runner's guesses and times stay here until the other one is through. The table is called turns.
import { DAY_MS } from '../../../game/lib/dates.js';
import { Refuse } from '../lib/errors.js';
import { newId } from '../lib/secrets.js';
import { LOOK, RACERS_ARE_FRIENDS } from '../lib/sql-parts.js';
import { friendsOf } from './awake.js';
import {
  RACE,
  RUN,
  RUN_ID,
  checkGuesses,
  deal,
  doneAt,
  friendToRace,
  isRun,
  raceOver,
  racer,
  readTimes,
  sideOf,
} from './duel-rules.js';

/** state: run (the first one is racing), left (it waits), turn (the other one is racing), done, no (never answered). a raced first, b is the friend. */
export function createRuns({ sql, now, stamp, limit, salt, viewRun, countRace }) {
  const one = async (id, pid) => {
    const [r] =
      await sql`select r.*, ${RACERS_ARE_FRIENDS} as pals, p.name as their_name, p.levels as their_levels, ${LOOK} as their_shown from turns r join players p on p.pid = case when r.a = ${pid} then r.b else r.a end left join accounts a on a.pid = p.pid where r.id = ${id} and (r.a = ${pid} or r.b = ${pid})`;
    if (!r?.pals) throw raceOver();
    return readTimes(r);
  };
  /** The run as an update has just written it, or as it stands when that came too late. */
  const after = ([now], r, pid) => (now ? { ...r, ...readTimes(now) } : one(r.id, pid));
  /** Ends a turn, once. It also becomes a race that is over, for the score between the two. */
  const finish = (
    id,
    won,
    done,
    why = null,
  ) => sql`with r as (update turns set state = 'done', won = ${won}, done_b = ${done}, why = ${why}, at = ${stamp()}::timestamptz, board = null, trail_a = '[]', trail_b = '[]' where id = ${id} and state = 'turn' returning *)
    insert into races (id, a, b, n, tier, state, at, won, why) select id, a, b, n, tier, 'done', at, won, why from r on conflict (id) do nothing`;
  /** Moves a run on as far as the clock says. Nobody has to stay for that: a turn is lost once the first one's time is over. */
  async function settle(r) {
    if (r.state === 'run') {
      const d = doneAt(r.trail_a, r.n);
      if (d)
        return after(
          await sql`update turns set state = 'left', done_a = ${d.t}, at = ${stamp()}::timestamptz where id = ${r.id} and state = 'run' returning *`,
          r,
          r.a,
        );
    }
    if (r.state === 'turn') {
      const d = doneAt(r.trail_b, r.n),
        late = now() - r.start > r.done_a + RACE.settle;
      if (d || late) {
        await finish(r.id, d && d.t <= r.done_a ? 'b' : 'a', d?.t ?? null);
        return after(await sql`select * from turns where id = ${r.id}`, r, r.b);
      }
    }
    return r;
  }
  const begin = () => stamp(now() + RACE.count + RACE.load);

  const friends = friendsOf({ sql, stamp });
  return {
    /** What waits between this player and each friend, what has ended since they last looked, and the run they are in. soon: whether they want no 1v1s today, as a promise. Then nobody's run is shown. */
    async waiting(pid, soon) {
      const t = now(),
        [got, calm] = await Promise.all([
          sql`select id, a, b, n, tier, state, at, start, seen, done_a, done_b, won, told from turns where (a = ${pid} or b = ${pid}) and (state in ('run', 'left', 'turn') or state = 'done' and a = ${pid} and not told)`,
          soon,
        ]),
        rows = got.map(readTimes),
        by = new Map(),
        news = [];
      let on = null;
      const of = p => by.get(p) || by.set(p, {}).get(p);
      for (const r of rows) {
        if (r.state === 'turn' && t - r.start > r.done_a + RACE.late + RACE.settle) {
          await finish(r.id, 'a', null);
          if (r.a === pid) news.push({ ...r, won: 'a', done_b: null });
          continue;
        } // whoever left in the middle
        if (r.state === 'done') news.push(r);
        else if (r.state === 'left' && t - r.at > RUN.wait)
          await sql`update turns set state = 'no', board = null, trail_a = '[]' where id = ${r.id} and state = 'left'`;
        else if (r.state === 'left') {
          if (r.a === pid) of(r.b).mine = r.at + RUN.wait - t;
          else if (!calm) of(r.a).theirs = { race: r.id, n: r.n, tier: r.tier, left: r.at + RUN.wait - t };
        } else if (r.state === 'turn' && r.a === pid) of(r.b).mine = RUN.wait;
        else if ((r.state === 'run') === (r.a === pid) && t - r.seen < RACE.away) on = r.id;
        else if (r.state === 'run' && r.b === pid && !calm && t - r.seen < RACE.away) of(r.a).racing = true; // it is on its way: no time, no board, and nothing to take yet
      }
      return {
        by,
        news: news.map(r => ({
          race: r.id,
          pid: r.b,
          me: r.done_a,
          them: r.done_b,
          won: r.won === 'a' ? 'me' : 'them',
        })),
        on,
      };
    },
    /** Races first, for a friend who isn't there. */
    async leave({ account, id, n, tier }) {
      const pid = racer(account),
        p = await friendToRace({ friends, salt, pid, id, n, tier });
      if (
        (
          await sql`select 1 from turns where a = ${pid} and b = ${p.pid} and (state = 'turn' or state = 'left' and at > ${stamp(now() - RUN.wait)}::timestamptz)`
        ).length
      )
        throw new Refuse(`${p.name} hasn’t raced your last run yet.`);
      await countRace(pid);
      await limit(null, `run:${pid}:${p.pid}`, DAY_MS, RUN.each, {
        why: `That’s a lot of runs for ${p.name}. Try again tomorrow.`,
      });
      await sql`delete from turns where a = ${pid} and state = 'run' or at < ${stamp(now() - RUN.keep)}::timestamptz`; // a run that was broken off is gone
      const key = RUN_ID + newId(),
        [board] = deal(n, tier, 1),
        t = stamp();
      const [open] =
        await sql`insert into turns (id, a, b, n, tier, board, at, start, seen) values (${key}, ${pid}, ${p.pid}, ${n}, ${tier}, ${JSON.stringify(board)}::jsonb, ${t}::timestamptz, ${begin()}::timestamptz, ${t}::timestamptz) on conflict do nothing returning id`;
      // several asked for at once: one board, not a choice of them. Either another one was first, or it came right after and took the place of this one
      const isTaken = () => new Refuse('You’re already on a run.', 409);
      if (!open) throw isTaken();
      const run = await one(key, pid).catch(problem => {
        throw problem.status === 404 ? isTaken() : problem;
      });
      return viewRun(run, pid);
    },
    /** The friend's turn. The board opens only once, so nobody can look at it first and race it later. */
    async take({ account, race }) {
      const pid = racer(account),
        r = await one(isRun(race) ? race : '', pid);
      if (r.b !== pid || (r.state !== 'turn' && (r.state !== 'left' || now() - r.at > RUN.wait))) throw raceOver();
      return viewRun(
        await settle(
          await after(
            await sql`update turns set state = 'turn', start = ${begin()}::timestamptz, seen = ${stamp()}::timestamptz where id = ${r.id} and state = 'left' returning *`,
            r,
            pid,
          ),
        ),
        pid,
      );
    },
    /** How it stands, with new guesses. */
    async race({ account, race, from, moves }) {
      const pid = racer(account);
      const r = await one(race, pid);
      const me = sideOf(r, pid);
      if (r.state !== (me === 'a' ? 'run' : 'turn')) return viewRun(r, pid);
      const had = r['trail_' + me],
        t = now();
      if (me === 'a' && t - r.start > RUN.long) {
        await sql`delete from turns where id = ${r.id} and state = 'run'`;
        throw raceOver();
      }
      const add =
          Array.isArray(moves) && moves.length ? checkGuesses(had, from, moves, r.n, r.board.s, r.start, t) : [],
        j = JSON.stringify(add),
        len = had.length;
      return viewRun(
        await settle(
          await after(
            await (me === 'a'
              ? sql`update turns set seen = ${stamp()}::timestamptz, trail_a = trail_a || ${j}::jsonb where id = ${r.id} and state = 'run' and jsonb_array_length(trail_a) = ${len} returning *`
              : sql`update turns set seen = ${stamp()}::timestamptz, trail_b = trail_b || ${j}::jsonb where id = ${r.id} and state = 'turn' and jsonb_array_length(trail_b) = ${len} returning *`),
            r,
            pid,
          ),
        ),
        pid,
      );
    },
    /** Breaking off: the first one's run is forgotten, the second one has lost. */
    async quit({ account, race }) {
      const pid = racer(account);
      await sql`delete from turns where id = ${race} and a = ${pid} and state = 'run'`;
      const [r] = await sql`select id from turns where id = ${race} and b = ${pid} and state = 'turn'`;
      if (r) await finish(r.id, 'a', null, 'left');
      return { ok: true };
    },
    /** The first one has heard how it ended. new: only the first time, because a win pays once. */
    async told({ account, race }) {
      const pid = racer(account);
      return {
        ok: true,
        new:
          isRun(race) &&
          (
            await sql`update turns set told = true where id = ${race} and a = ${pid} and state = 'done' and not told returning id`
          ).length > 0,
      };
    },
  };
}
