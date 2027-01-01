// 1v1: two friends race on the same board, best of three rounds. One asks, the other says yes, and only friends can ask each other.
// Both phones ask how it stands about once a second and bring their guesses along. The server deals the boards, checks every guess and keeps the clock.
// A race moves on when either of the two asks, so nothing has to run in between.
import { randomBytes } from 'node:crypto';
import { DAY, Refuse, pairId } from './shared.js';
import { colOf, generate } from '../../game/rules/board-logic.js';
import { stuckAfter } from '../../game/rules/modes.js';
import {
  AWAKE_MS,
  CALM_MS,
  COUNTDOWN_MS,
  DUEL_SIZES,
  DUEL_TIERS,
  INVITE_MS,
  LOST_MS,
  ROUNDS_TO_WIN,
  ROUND_BREAK_MS,
} from '../../game/rules/duel-timing.js';
import { isRun, runs } from './runs.js';

export const RACE = {
  ask: INVITE_MS,
  count: COUNTDOWN_MS,
  load: 1500,
  rest: ROUND_BREAK_MS,
  stuck: 5000,
  away: LOST_MS,
  here: 50000,
  just: AWAKE_MS,
  late: 4000,
  settle: 1200,
  wins: ROUNDS_TO_WIN,
  pepper: 300,
}; // milliseconds, but for wins. late: how much later than it says a guess may arrive. settle: so long the other's last guess may still be on its way. stuck: nobody guesses sooner than this after a wrong guess. The waits grow (STUCK in game/rules/modes.js) and the page keeps to them, but one that was open before 2.33.0 knows only 5 seconds, and its race must not break. pepper: nobody finds one faster than this. here: so long somebody counts as awake after their page last said so. just: so long they can still be asked, because a friend may have the list or Ready? open since then
export const SIZES = DUEL_SIZES,
  TIERS = DUEL_TIERS;
const SAYS = ['meow', 'hiss'],
  ASKS = 100;
const other = s => (s === 'a' ? 'b' : 'a');
/** When all of a board's Peppers were found, on the race's clock, and when the server heard of it. Null while some are missing. */
export const doneAt = (trail, n) => {
  const hits = trail.filter(m => m[2]);
  return hits.length === n ? { t: Math.max(hits.at(-1)[3], n * RACE.pepper), at: hits.at(-1)[4] } : null;
};

export const deal = (n, tier, many = 2 * RACE.wins - 1) =>
  Array.from({ length: many }, () => {
    const p = generate({ n, tier, seed: randomBytes(16).toString('hex'), tries: 300 });
    return { r: p.r, s: String(p.s) };
  });
/** The new ones among the guesses a page sends, if they can be true. had: what is known already, from: how many of those the page knew of. Each is [ms since the start, square], and is kept as [ms, square, right?, ms that counts, moment it came in]. */
export function checked(had, from, moves, n, s, start, t) {
  if (!Number.isInteger(from) || from < 0 || moves.length > n * n) throw new Refuse('bad run');
  const more = moves.slice(Math.max(0, had.length - from));
  if (from > had.length || !more.length || doneAt(had, n)) return [];
  const add = [];
  let last = had.at(-1);
  for (const m of more) {
    if (!Array.isArray(m) || !Number.isInteger(m[0]) || !Number.isInteger(m[1]) || m[1] < 0 || m[1] >= n * n)
      throw new Refuse('bad run');
    const [at, i] = m,
      y = (i / n) | 0,
      hit = colOf(s, y) === i % n;
    if (
      at < (last ? last[0] + (last[2] ? 0 : RACE.stuck - 150) : 0) ||
      at > t - start + 500 ||
      (hit && [...had, ...add].some(h => h[2] && h[1] === i))
    )
      throw new Refuse('bad run');
    add.push((last = [at, i, hit, Math.max(at, t - start - RACE.late), t]));
  }
  if (had.length + add.length > n * n) throw new Refuse('bad run');
  return add;
}

export function races({ sql, now, limit, favourites, salt }) {
  const stamp = (t = now()) => new Date(t).toISOString();
  const need = a => {
    if (!a) throw new Refuse('signed out', 401);
    if (!a.name) throw new Refuse('Pick a nickname first, so your friends know who you are.');
    return a;
  };
  const ms = r => {
    for (const k of ['at', 'start', 'seen_a', 'seen_b']) r[k] = r[k] == null ? null : +new Date(r[k]);
    return r;
  };
  /** A race, with what the other one is called and wears, and whether the two are friends right now. A race lasts only as long as that. */
  const one = async (id, pid) => {
    const [r] =
      typeof id === 'string'
        ? await sql`select r.*, exists (select 1 from friends f where f.state = 'yes' and (f.a = r.a and f.b = r.b or f.a = r.b and f.b = r.a)) as pals, p.name as their_name, p.levels as their_levels, a.shown - 'own' - 'shiny' - 'found' as their_shown from races r join players p on p.pid = case when r.a = ${pid} then r.b else r.a end left join accounts a on a.pid = p.pid where r.id = ${id} and (r.a = ${pid} or r.b = ${pid})`
        : [];
    if (!r) throw new Refuse('That race is over.', 404);
    return ms(r);
  };
  /** The race as an update has just written it, or as it stands when somebody else was quicker. */
  const after = ([now], r, me) => (now ? { ...r, ...ms(now) } : one(r.id, r[me]));
  /** The race, if the two are still friends. If not it is over for both, without a winner. */
  const still = async r => {
    if (r.pals) return r;
    await sql`update races set state = case when state = 'asked' then 'no' else 'done' end, boards = '[]' where id = ${r.id} and state in ('asked', 'on')`;
    throw new Refuse('That race is over.', 404);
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
    if (t - r['seen_' + other(me)] > RACE.away)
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
      add = checked(had, from, moves, r.n, r.boards[r.round - 1].s, r.start, now());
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
  /** A race as one of the two may see it: how many the other has found, never where. The board comes with the countdown. */
  async function view(r, me) {
    const you = other(me),
      t = now(),
      name = r.their_name || 'Somebody',
      look =
        r.their_name &&
        (await favourites([{ pid: r[you], name, levels: r.their_levels, shown: r.their_shown }])).get(name),
      mine = r['trail_' + me],
      theirs = r['trail_' + you],
      slip = theirs.at(-1),
      won = w => (w == null ? null : w === me ? 'me' : 'them');
    return {
      ok: true,
      race: r.id,
      state: r.state,
      why: r.why || '',
      mine: me === 'a',
      them: { id: pairId(salt, r[me], r[you]), name, ...look },
      n: r.n,
      tier: r.tier,
      round: r.round,
      wins: [r['wins_' + me], r['wins_' + you]],
      won: won(r.won),
      log: r.log.map(l => ({ me: l[me], them: l[you], won: won(l.won) })),
      ...(r.state === 'asked' && { left: Math.max(0, r.at + RACE.ask - t) }),
      ...(r.state === 'on' && {
        left: r.start - t,
        ...(r.start - t <= RACE.count + RACE.load && { r: r.boards[r.round - 1].r }),
        have: mine.length,
        trail: mine.map(m => [m[0], m[1], m[2]]),
        found: Math.min(theirs.filter(m => m[2]).length, r.n - 1),
        /* the last one shows when the round is decided */ stuck:
          !!slip &&
          t - r.start - slip[0] <
            stuckAfter(
              theirs.map(m => m[2]),
              r.tier,
            ),
        away: Math.max(0, t - r['seen_' + you]),
        says: r['say_' + you],
      }),
    };
  }
  const mates = pid =>
    sql`select p.pid, p.name, p.levels, p.here, p.calm > ${stamp()}::timestamptz as calm, a.shown - 'own' - 'shiny' - 'found' as shown from friends f join players p on p.pid = case when f.a = ${pid} then f.b else f.a end left join accounts a on a.pid = p.pid where f.state = 'yes' and (f.a = ${pid} or f.b = ${pid})`;
  const asks = pid =>
      limit(null, 'race:' + pid, DAY, ASKS, { why: 'That’s a lot of races for one day. Pepper needs a nap.' }),
    solo = runs({ sql, now, limit, favourites, salt, need, mates, asks });
  /** Who is awake: the one answer for the list, for Ready? and for the ask itself. An ask lasts longer than the list, so whoever was shown as awake can be asked. */
  const awake = (p, long = RACE.here) => !p.calm && !!p.here && now() - new Date(p.here) < long;
  const side = (r, pid) => (r.a === pid ? 'a' : 'b');

  return {
    doing: {
      /** Who could race now, whether somebody is asking, and the race this player is in. Asking this also says: I'm here. */
      async rivals({ account }) {
        const { pid } = need(account),
          t = now(),
          me =
            sql`update players set here = ${stamp()}::timestamptz where pid = ${pid} returning calm > ${stamp()}::timestamptz as calm`.then(
              ([p]) => !!p?.calm,
            );
        const [rows, [ask], calm, { by, news, on }, busy] = await Promise.all([
            sql`select p.pid, p.name, p.levels, a.shown - 'own' - 'shiny' - 'found' as shown, p.here, p.calm > ${stamp()}::timestamptz as calm, coalesce(s.won, 0) as won, coalesce(s.lost, 0) as lost from friends f join players p on p.pid = case when f.a = ${pid} then f.b else f.a end left join accounts a on a.pid = p.pid
        left join (select case when a = ${pid} then b else a end as pid, count(*) filter (where (won = 'a') = (a = ${pid}))::int as won, count(*) filter (where (won = 'a') <> (a = ${pid}))::int as lost from races where (a = ${pid} or b = ${pid}) and state = 'done' and won is not null group by 1) s on s.pid = p.pid
        where f.state = 'yes' and (f.a = ${pid} or f.b = ${pid}) and p.name is not null order by lower(p.name)`,
            sql`select r.*, true as pals, p.name as their_name, p.levels as their_levels, a.shown - 'own' - 'shiny' - 'found' as their_shown from races r join players p on p.pid = r.a left join accounts a on a.pid = p.pid where r.b = ${pid} and r.state = 'asked' and r.at > ${stamp(t - RACE.ask)}::timestamptz and exists (select 1 from friends f where f.state = 'yes' and (f.a = r.a and f.b = r.b or f.a = r.b and f.b = r.a)) order by r.at desc limit 1`,
            me,
            solo.waiting(pid, me),
            running(pid),
          ]),
          look = await favourites(rows),
          nameOf = new Map(rows.map(p => [p.pid, p]));
        return {
          ok: true,
          calm,
          on: busy || on,
          news: news
            .filter(n => nameOf.has(n.pid))
            .map(({ pid: them, ...n }) => ({ ...n, id: pairId(salt, pid, them), name: nameOf.get(them).name })),
          ask: ask ? await view(ms(ask), 'b') : null,
          friends: rows.map(p => ({
            id: pairId(salt, pid, p.pid),
            name: p.name,
            awake: awake(p),
            won: p.won,
            lost: p.lost,
            ...by.get(p.pid),
            ...look.get(p.name),
          })),
        };
      },
      /** "No 1v1s today", and the way back. */
      async calm({ account, on }) {
        const { pid } = need(account);
        await sql`update players set calm = ${on === true ? stamp(now() + CALM_MS) : null}::timestamptz where pid = ${pid}`;
        if (on === true) await sql`update races set state = 'no' where b = ${pid} and state = 'asked'`;
        return { ok: true, calm: on === true };
      },
      async raceask({ account, id, n, tier }) {
        const { pid } = need(account);
        if (!SIZES.includes(n) || !TIERS.includes(tier)) throw new Refuse('bad request');
        const p = (await mates(pid)).find(p => pairId(salt, pid, p.pid) === id);
        if (!p) throw new Refuse('You can only race your friends.', 404);
        const [[back], busy] = await Promise.all([
          sql`select id from races where a = ${p.pid} and b = ${pid} and state = 'asked' and at > ${stamp(now() - RACE.ask)}::timestamptz order by at desc limit 1`,
          running(p.pid),
        ]);
        if (back) return this.raceanswer({ account, race: back.id, yes: true }); // both asked: then both want to
        if (!awake(p, RACE.just)) throw new Refuse(`${p.name} is asleep right now. Try again when they’re awake.`);
        if (busy) throw new Refuse(`${p.name} is in a race right now.`);
        await asks(pid);
        await Promise.all([
          sql`update races set state = 'no' where a = ${pid} and state = 'asked'`,
          sql`update players set calm = null where pid = ${pid} and calm is not null`,
        ]);
        const [r] =
          await sql`insert into races (id, a, b, n, tier, at, seen_a) values (${randomBytes(12).toString('hex')}, ${pid}, ${p.pid}, ${n}, ${tier}, ${stamp()}::timestamptz, ${stamp()}::timestamptz) returning *`;
        if (Math.random() < 0.02)
          await sql`delete from races where at < ${stamp(now() - DAY)}::timestamptz and state <> 'done'`;
        return view({ ...ms(r), their_name: p.name, their_levels: p.levels, their_shown: p.shown }, 'a');
      },
      async raceanswer({ account, race, yes }) {
        const { pid } = need(account);
        let r = await settle(await still(await one(race, pid)), 'b');
        if (r.b === pid && r.state === 'on' && yes === true) return view(r, 'b');
        /* said twice */ if (r.b !== pid || r.state !== 'asked') throw new Refuse('They have stopped asking.', 404);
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
            sql`update races set state = 'no' where a in (${r.a}, ${r.b}) and state = 'asked'`,
            sql`update races set state = 'done', won = case when a = ${r.a} or a = ${r.b} and b <> ${r.a} then 'b' else 'a' end, why = 'left', boards = '[]' where state = 'on' and (a in (${r.a}, ${r.b}) or b in (${r.a}, ${r.b})) and (start, id) < (${stamp(t + RACE.count + RACE.load)}::timestamptz, ${r.id}::text)`,
          ]);
        return view(await one(r.id, pid), 'b');
      },
      /** How it stands. round, from and moves: new guesses. say: a meow or a hiss. */
      async race({ account, race, round, from, moves, say }) {
        if (isRun(race)) return solo.race({ account, race, from, moves });
        const { pid } = need(account),
          t = stamp(),
          said = SAYS.includes(say) ? JSON.stringify({ what: say, at: now() }) : null;
        if (typeof race !== 'string') throw new Refuse('That race is over.', 404);
        const [got] =
          await sql`with here as (update races set seen_a = case when a = ${pid} then ${t}::timestamptz else seen_a end, say_a = case when a = ${pid} then coalesce(${said}::jsonb, say_a) else say_a end, seen_b = case when b = ${pid} then ${t}::timestamptz else seen_b end, say_b = case when b = ${pid} then coalesce(${said}::jsonb, say_b) else say_b end
        where id = ${race} and (a = ${pid} or b = ${pid}) and state in ('on', 'asked') returning *)
        select r.*, exists (select 1 from friends f where f.state = 'yes' and (f.a = r.a and f.b = r.b or f.a = r.b and f.b = r.a)) as pals, p.name as their_name, p.levels as their_levels, a.shown - 'own' - 'shiny' - 'found' as their_shown from (select * from here union all select * from races where id = ${race} and (a = ${pid} or b = ${pid}) and not exists (select 1 from here)) r join players p on p.pid = case when r.a = ${pid} then r.b else r.a end left join accounts a on a.pid = p.pid`; // says "I'm here" and hears how it stands, both at once
        if (!got) throw new Refuse('That race is over.', 404);
        let r = await still(ms(got));
        const me = side(r, pid);
        if (r.state === 'asked' && me === 'a') {
          const [back] =
            await sql`select id from races where a = ${r.b} and b = ${pid} and state = 'asked' and id < ${r.id} and at > ${stamp(now() - RACE.ask)}::timestamptz order by id limit 1`;
          if (back) {
            await sql`update races set state = 'no' where id = ${r.id} and state = 'asked'`;
            return this.raceanswer({ account, race: back.id, yes: true });
          }
        } // both asked in the same moment: one of the two asks becomes the race
        if (Array.isArray(moves) && moves.length) r = await guess(r, me, round, from, moves);
        return view(await settle(r, me), me);
      },
      async raceleave({ account, race }) {
        if (isRun(race)) return solo.quit({ account, race });
        const { pid } = need(account),
          over =
            typeof race === 'string'
              ? await sql`with o as (update races set state = case when state = 'asked' then 'no' else 'done' end, won = case when state <> 'on' then null when a = ${pid} then 'b' else 'a' end, why = 'left', boards = '[]' where id = ${race} and (a = ${pid} or b = ${pid}) and state in ('asked', 'on')) select 1 from races where id = ${race} and (a = ${pid} or b = ${pid})`
              : [];
        if (!over.length) throw new Refuse('That race is over.', 404);
        return { ok: true };
      },
      runleave: solo.leave,
      runtake: solo.take,
      runtold: solo.told, // against a friend who is asleep
    },
  };
}
