// 1v1: two friends race on the same board, best of three rounds. One asks, the other says yes, and only friends can ask each other.
// Both phones ask how it stands about once a second and bring their guesses along. The server deals the boards, checks every guess and keeps the clock.
// A race moves on when either of the two asks, so nothing has to run in between.
import { DAY_MS } from '../../../game/lib/dates.js';
import { Refuse } from '../lib/errors.js';
import { newId } from '../lib/secrets.js';
import { LOOK, RACERS_ARE_FRIENDS, part } from '../lib/sql-parts.js';
import { friendsOf, isAwake } from './awake.js';
import {
  RACE,
  checkGuesses,
  deal,
  doneAt,
  friendToRace,
  otherSide,
  raceOver,
  racer,
  readTimes,
  sideOf,
} from './duel-rules.js';

const SAYS = ['meow', 'hiss'];

/** viewRace: see race-view.js. countRace(pid): one more race asked for today, or a refusal. */
export function createRaces({ sql, now, stamp, salt, viewRace, countRace }) {
  /** An open ask ends. One that nobody came back to was missed, see wasMissed. */
  const noOrMissed = t => part`state = 'no', why = case when at < ${stamp(t - RACE.ask)}::timestamptz then 'late' end`;
  /** A race, with what the other one is called and wears, and whether the two are friends right now. A race lasts only as long as that. */
  const one = async (id, pid) => {
    const [r] =
      typeof id === 'string'
        ? await sql`select r.*, ${RACERS_ARE_FRIENDS} as pals, p.name as their_name, p.levels as their_levels, ${LOOK} as their_shown from races r join players p on p.pid = case when r.a = ${pid} then r.b else r.a end left join accounts a on a.pid = p.pid where r.id = ${id} and (r.a = ${pid} or r.b = ${pid})`
        : [];
    if (!r) throw raceOver();
    return readTimes(r);
  };
  /** The race as an update has just written it, or as it stands when somebody else was quicker. */
  const after = ([now], r, me) => (now ? { ...r, ...readTimes(now) } : one(r.id, r[me]));
  /** The race, if the two are still friends. If not it is over for both, without a winner. */
  const still = async r => {
    if (r.pals) return r;
    await sql`update races set state = case when state = 'asked' then 'no' else 'done' end, boards = '[]' where id = ${r.id} and state in ('asked', 'on')`;
    throw raceOver();
  };
  /** The race somebody is in right now: running, and they were heard of lately. */
  const running = async pid =>
    (
      await sql`select id from races where state = 'on' and (a = ${pid} or b = ${pid}) and case when a = ${pid} then seen_a else seen_b end > ${stamp(now() - RACE.away)}::timestamptz order by at desc limit 1`
    )[0]?.id || null;

  /** Moves a race on as far as the clock says. me: which side is asking. */
  async function settle(r, me) {
    const t = now();
    if (r.state === 'asked') {
      if (t - r.at > RACE.ask)
        return after(
          await sql`update races set state = 'no', why = 'late' where id = ${r.id} and state = 'asked' returning *`,
          r,
          me,
        );
      return r;
    }
    if (r.state !== 'on') return r;
    const A = doneAt(r.trail_a, r.n),
      B = doneAt(r.trail_b, r.n),
      first = A && B ? Math.min(A.at, B.at) : (A || B)?.at;
    if ((A && B) || (first != null && t - first > RACE.settle)) {
      // a round is won by the clock both share, not by who was heard first
      const won = !B || (A && A.t <= B.t) ? 'a' : 'b',
        wins = { a: r.wins_a + (won === 'a'), b: r.wins_b + (won === 'b') },
        over = wins[won] >= RACE.wins,
        log = JSON.stringify([...r.log, { a: A?.t ?? null, b: B?.t ?? null, won }]);
      return after(
        await sql`update races set wins_a = ${wins.a}, wins_b = ${wins.b}, log = ${log}::jsonb, state = ${over ? 'done' : 'on'}, won = ${over ? won : null}, round = round + 1, start = ${stamp(t + RACE.rest + RACE.count)}::timestamptz, trail_a = '[]', trail_b = '[]', boards = case when ${over} then '[]'::jsonb else boards end where id = ${r.id} and round = ${r.round} and state = 'on' returning *`,
        r,
        me,
      ); // asked twice at once, only one of them finds the old round
    }
    if (t - r['seen_' + otherSide(me)] > RACE.away)
      return after(
        await sql`update races set state = 'done', won = ${me}, why = 'away', boards = '[]' where id = ${r.id} and state = 'on' returning *`,
        r,
        me,
      );
    return r;
  }
  /** Adds guesses to this round. */
  async function guess(r, me, round, from, moves) {
    if (r.state !== 'on' || round !== r.round) return r; // the round ended while they were on their way
    const had = r['trail_' + me],
      add = checkGuesses(had, from, moves, r.n, r.boards[r.round - 1].s, r.start, now());
    if (!add.length) return r;
    const j = JSON.stringify(add),
      len = had.length;
    return after(
      await (me === 'a'
        ? sql`update races set trail_a = trail_a || ${j}::jsonb where id = ${r.id} and round = ${r.round} and state = 'on' and jsonb_array_length(trail_a) = ${len} returning *`
        : sql`update races set trail_b = trail_b || ${j}::jsonb where id = ${r.id} and round = ${r.round} and state = 'on' and jsonb_array_length(trail_b) = ${len} returning *`),
      r,
      me,
    );
  }
  const friends = friendsOf({ sql, stamp });
  /** The other one says yes or no. */
  async function answer({ account, race, yes }) {
    const pid = racer(account);
    const r = await settle(await still(await one(race, pid)), 'b');
    if (r.b === pid && r.state === 'on' && yes === true) return viewRace(r, 'b'); // said twice
    if (r.b !== pid || r.state !== 'asked') throw new Refuse('They have stopped asking.', 404);
    if (yes !== true) {
      await sql`update races set state = 'no' where id = ${r.id} and state = 'asked'`;
      return { ok: true };
    }
    const busy = await running(r.a);
    if (busy && busy !== r.id) {
      await sql`update races set state = 'no' where id = ${r.id} and state = 'asked'`;
      throw new Refuse('They are in a race right now.');
    }
    const t = now(),
      boards = JSON.stringify(deal(r.n, r.tier)),
      [begun] =
        await sql`update races set state = 'on', boards = ${boards}::jsonb, round = 1, start = ${stamp(t + RACE.count + RACE.load)}::timestamptz, seen_a = ${stamp(t)}::timestamptz, seen_b = ${stamp(t)}::timestamptz where id = ${r.id} and state = 'asked' returning id`;
    if (begun)
      await Promise.all([
        // one race at a time, for both: their open asks end, and so does a race that began before this one
        sql`update races set ${noOrMissed(t)} where a in (${r.a}, ${r.b}) and state = 'asked'`,
        sql`update races set state = 'done', won = case when a = ${r.a} or a = ${r.b} and b <> ${r.a} then 'b' else 'a' end, why = 'left', boards = '[]' where state = 'on' and (a in (${r.a}, ${r.b}) or b in (${r.a}, ${r.b})) and (start, id) < (${stamp(t + RACE.count + RACE.load)}::timestamptz, ${r.id}::text)`,
      ]);
    return viewRace(await one(r.id, pid), 'b');
  }
  return {
    /** The id of the race somebody is in, or null. */
    running,
    actions: {
      /** Asks a friend for a race. n: the size of the board, tier: how hard it is. */
      async raceask({ account, id, n, tier }) {
        const pid = racer(account),
          p = await friendToRace({ friends, salt, pid, id, n, tier });
        const [[back], busy] = await Promise.all([
          sql`select id from races where a = ${p.pid} and b = ${pid} and state = 'asked' and at > ${stamp(now() - RACE.ask)}::timestamptz order by at desc limit 1`,
          running(p.pid),
        ]);
        if (back) return answer({ account, race: back.id, yes: true }); // both asked: then both want to
        if (!isAwake(p, now(), RACE.just))
          throw new Refuse(`${p.name} is asleep right now. Try again when they’re awake.`);
        if (busy) throw new Refuse(`${p.name} is in a race right now.`);
        await countRace(pid);
        await Promise.all([
          sql`update races set ${noOrMissed(now())} where a = ${pid} and state = 'asked'`,
          sql`update players set calm = null where pid = ${pid} and calm is not null`,
        ]);
        const [r] =
          await sql`insert into races (id, a, b, n, tier, at, seen_a) values (${newId()}, ${pid}, ${p.pid}, ${n}, ${tier}, ${stamp()}::timestamptz, ${stamp()}::timestamptz) returning *`;
        if (Math.random() < 0.02)
          await sql`delete from races where at < ${stamp(now() - DAY_MS)}::timestamptz and state <> 'done'`;
        return viewRace({ ...readTimes(r), their_name: p.name, their_levels: p.levels, their_shown: p.shown }, 'a');
      },
      raceanswer: answer,
      /** How it stands. round, from and moves: new guesses. say: a meow or a hiss. */
      async race({ account, race, round, from, moves, say }) {
        const pid = racer(account),
          t = stamp(),
          said = SAYS.includes(say) ? JSON.stringify({ what: say, at: now() }) : null;
        if (typeof race !== 'string') throw raceOver();
        const [got] =
          await sql`with here as (update races set seen_a = case when a = ${pid} then ${t}::timestamptz else seen_a end, say_a = case when a = ${pid} then coalesce(${said}::jsonb, say_a) else say_a end, seen_b = case when b = ${pid} then ${t}::timestamptz else seen_b end, say_b = case when b = ${pid} then coalesce(${said}::jsonb, say_b) else say_b end
        where id = ${race} and (a = ${pid} or b = ${pid}) and state in ('on', 'asked') returning *)
        select r.*, ${RACERS_ARE_FRIENDS} as pals, p.name as their_name, p.levels as their_levels, ${LOOK} as their_shown from (select * from here union all select * from races where id = ${race} and (a = ${pid} or b = ${pid}) and not exists (select 1 from here)) r join players p on p.pid = case when r.a = ${pid} then r.b else r.a end left join accounts a on a.pid = p.pid`; // says "I'm here" and hears how it stands, both at once
        if (!got) throw raceOver();
        let r = await still(readTimes(got));
        const me = sideOf(r, pid);
        if (r.state === 'asked' && me === 'a') {
          const [back] =
            await sql`select id from races where a = ${r.b} and b = ${pid} and state = 'asked' and id < ${r.id} and at > ${stamp(now() - RACE.ask)}::timestamptz order by id limit 1`;
          if (back) {
            await sql`update races set state = 'no' where id = ${r.id} and state = 'asked'`;
            return answer({ account, race: back.id, yes: true });
          }
        } // both asked in the same moment: one of the two asks becomes the race
        if (Array.isArray(moves) && moves.length) r = await guess(r, me, round, from, moves);
        return viewRace(await settle(r, me), me);
      },
      /** Leaves a race, which the other one has won then, or takes an ask back. */
      async raceleave({ account, race }) {
        const pid = racer(account),
          over =
            typeof race === 'string'
              ? await sql`with o as (update races set state = case when state = 'asked' then 'no' else 'done' end, won = case when state <> 'on' then null when a = ${pid} then 'b' else 'a' end, why = 'left', boards = '[]' where id = ${race} and (a = ${pid} or b = ${pid}) and state in ('asked', 'on')) select 1 from races where id = ${race} and (a = ${pid} or b = ${pid})`
              : [];
        if (!over.length) throw raceOver();
        return { ok: true };
      },
    },
  };
}
