// 1v1 against somebody who is asleep. One races first, alone, on one board. The other gets the same board when they're back and races that run:
// it comes back guess by guess, as it was made. Whoever took less time has won. For the page both halves look like a race (races.js) of one round,
// so they answer in the same shape. The runner's guesses and times stay here until the other one is through.
import { randomBytes } from 'node:crypto';
import { DAY, Refuse, pairId } from './shared.js';
import { RACE, SIZES, TIERS, checked, deal, doneAt } from './races.js';
import { RUN_WAIT_MS } from '../../game/rules/duel-timing.js';
import { HOUR_MS } from '../../game/lib/dates.js';
import { stuckAfter } from '../../game/rules/modes.js';

export const RUN = { wait: RUN_WAIT_MS, each: 10, keep: 30 * DAY, long: HOUR_MS }; // wait: so long a run waits for its answer. each: runs a day for one friend, so nobody tries until a board suits them. keep: how long an outcome waits to be read. long: nobody needs more for one board
const PRE = 'run';
export const isRun = id => typeof id === 'string' && id.startsWith(PRE);

/** state: run (the first one is racing), left (it waits), turn (the other one is racing), done, no (never answered). a raced first, b is the friend. */
export function runs({ sql, now, limit, favourites, salt, need, mates, asks }) {
  const stamp = (t = now()) => new Date(t).toISOString(),
    ms = r => {
      for (const k of ['at', 'start', 'seen']) r[k] = r[k] == null ? null : +new Date(r[k]);
      return r;
    };
  const one = async (id, pid) => {
    const [r] =
      await sql`select r.*, exists (select 1 from friends f where f.state = 'yes' and (f.a = r.a and f.b = r.b or f.a = r.b and f.b = r.a)) as pals, p.name as their_name, p.levels as their_levels, a.shown - 'own' - 'shiny' - 'found' as their_shown from turns r join players p on p.pid = case when r.a = ${pid} then r.b else r.a end left join accounts a on a.pid = p.pid where r.id = ${id} and (r.a = ${pid} or r.b = ${pid})`;
    if (!r?.pals) throw new Refuse('That race is over.', 404);
    return ms(r);
  };
  /** The run as an update has just written it, or as it stands when that came too late. */
  const after = ([now], r, pid) => (now ? { ...r, ...ms(now) } : one(r.id, pid));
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
  async function view(r, pid) {
    const me = r.a === pid ? 'a' : 'b',
      you = me === 'a' ? r.b : r.a,
      name = r.their_name || 'Somebody',
      look =
        r.their_name &&
        (await favourites([{ pid: you, name, levels: r.their_levels, shown: r.their_shown }])).get(name),
      t = now(),
      on = me === 'a' ? r.state === 'run' : r.state === 'turn',
      won = r.won && (r.won === me ? 'me' : 'them');
    const mine = r['trail_' + me],
      theirs = me === 'b' && on ? r.trail_a.filter(m => m[3] <= t - r.start) : [],
      slip = theirs.at(-1),
      ends = me === 'a' ? !on : r.state === 'done';
    return {
      ok: true,
      race: r.id,
      solo: me === 'a' ? 'run' : 'turn',
      state: on ? 'on' : ends ? 'done' : 'no',
      why: r.why || '',
      mine: me === 'a',
      them: { id: pairId(salt, pid, you), name, ...look },
      n: r.n,
      tier: r.tier,
      round: 1,
      wins: [+(won === 'me'), +(won === 'them')],
      won: won || null,
      log: ends
        ? [
            {
              me: r['done_' + me],
              them: r.state === 'done' ? r['done_' + (me === 'a' ? 'b' : 'a')] : null,
              won: won || null,
            },
          ]
        : [],
      ...(on && {
        left: r.start - t,
        r: r.board.r,
        have: mine.length,
        trail: mine.map(m => [m[0], m[1], m[2]]),
        found: Math.min(theirs.filter(m => m[2]).length, r.n - 1),
        stuck:
          !!slip &&
          t - r.start - slip[3] <
            stuckAfter(
              theirs.map(m => m[2]),
              r.tier,
            ),
        away: 0,
        says: null,
      }),
    };
  }
  const begin = () => stamp(now() + RACE.count + RACE.load);

  return {
    /** What waits between this player and each friend, what has ended since they last looked, and the run they are in. soon: whether they want no 1v1s today, as a promise. Then nobody's run is shown. */
    async waiting(pid, soon) {
      const t = now(),
        [got, calm] = await Promise.all([
          sql`select id, a, b, n, tier, state, at, start, seen, done_a, done_b, won, told from turns where (a = ${pid} or b = ${pid}) and (state in ('run', 'left', 'turn') or state = 'done' and a = ${pid} and not told)`,
          soon,
        ]),
        rows = got.map(ms),
        by = new Map(),
        news = [];
      let on = null;
      const of = p => by.get(p) || by.set(p, {}).get(p);
      for (let r of rows) {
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
      const { pid } = need(account);
      if (!SIZES.includes(n) || !TIERS.includes(tier)) throw new Refuse('bad request');
      const p = (await mates(pid)).find(p => pairId(salt, pid, p.pid) === id);
      if (!p) throw new Refuse('You can only race your friends.', 404);
      if (
        (
          await sql`select 1 from turns where a = ${pid} and b = ${p.pid} and (state = 'turn' or state = 'left' and at > ${stamp(now() - RUN.wait)}::timestamptz)`
        ).length
      )
        throw new Refuse(`${p.name} hasn’t raced your last run yet.`);
      await asks(pid);
      await limit(null, `run:${pid}:${p.pid}`, DAY, RUN.each, {
        why: `That’s a lot of runs for ${p.name}. Try again tomorrow.`,
      });
      await sql`delete from turns where a = ${pid} and state = 'run' or at < ${stamp(now() - RUN.keep)}::timestamptz`; // a run that was broken off is gone
      const key = PRE + randomBytes(12).toString('hex'),
        [board] = deal(n, tier, 1),
        t = stamp();
      const [open] =
        await sql`insert into turns (id, a, b, n, tier, board, at, start, seen) values (${key}, ${pid}, ${p.pid}, ${n}, ${tier}, ${JSON.stringify(board)}::jsonb, ${t}::timestamptz, ${begin()}::timestamptz, ${t}::timestamptz) on conflict do nothing returning id`;
      if (!open) throw new Refuse('You’re already on a run.', 409); // several asked for at once: one board, not a choice of them
      return view(await one(key, pid), pid);
    },
    /** The friend's turn. The board opens only once, so nobody can look at it first and race it later. */
    async take({ account, race }) {
      const { pid } = need(account),
        r = await one(isRun(race) ? race : '', pid);
      if (r.b !== pid || (r.state !== 'turn' && (r.state !== 'left' || now() - r.at > RUN.wait)))
        throw new Refuse('That race is over.', 404);
      return view(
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
      const { pid } = need(account);
      let r = await one(race, pid);
      const me = r.a === pid ? 'a' : 'b';
      if (r.state !== (me === 'a' ? 'run' : 'turn')) return view(r, pid);
      const had = r['trail_' + me],
        t = now();
      if (me === 'a' && t - r.start > RUN.long) {
        await sql`delete from turns where id = ${r.id} and state = 'run'`;
        throw new Refuse('That race is over.', 404);
      }
      const add = Array.isArray(moves) && moves.length ? checked(had, from, moves, r.n, r.board.s, r.start, t) : [],
        j = JSON.stringify(add),
        len = had.length;
      return view(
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
      const { pid } = need(account);
      await sql`delete from turns where id = ${race} and a = ${pid} and state = 'run'`;
      const [r] = await sql`select id from turns where id = ${race} and b = ${pid} and state = 'turn'`;
      if (r) await finish(r.id, 'a', null, 'left');
      return { ok: true };
    },
    /** The first one has heard how it ended. new: only the first time, because a win pays once. */
    async told({ account, race }) {
      const { pid } = need(account);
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
