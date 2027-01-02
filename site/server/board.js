// The daily leaderboard. Players are a random key kept in their browser; only its hash is stored.
// A time counts when the run was started here, the moves replay to the right answer, and the clock adds up.
import { randomBytes } from 'node:crypto';
import {
  DAY,
  MINUTE,
  Refuse,
  alone,
  goneKey,
  handler,
  hash,
  inbox,
  limiter,
  options,
  pairId,
  readBody,
  solvedHow,
  tally,
} from './shared.js';

import { review } from './review.js';
import { wayOf } from './signs.js';
import { colOf, generate } from '../../game/rules/board-logic.js';
import { nextTurn, turned } from '../../game/rules/turned-board.js';
import { DEAR, FIND, HINT, SLIP, dayPoints, levelPoints, penalty } from '../../game/rules/points.js';
import { TITLES, longest, titleOf } from '../../game/rules/ranks.js';
import { dailyPlace } from '../../game/rules/calendar.js';
import {
  LEVELS_AT_ONCE,
  MOVES_AT_ONCE,
  MOVES_MOST,
  SENT_NAME_MOST,
  TROUBLE_KINDS,
  TROUBLE_TEXT_MOST,
} from '../../game/rules/limits.js';
import { HEADERS } from '../../game/config.js';
import { dayNumber, utcDay } from '../../game/lib/dates.js';
import { plan } from '../../game/rules/daily-rhythm.js';
import { packsIn } from '../../game/rules/packs.js';
import { books } from './books.js';
import { chests } from './chests.js';
import { friends } from './friends.js';
import { hardcore } from './hardcore.js';
import { EVER, lists } from './lists.js';
import { races } from './races.js';

const MAX_BODY = 90000,
  A_DAY = 120,
  OPEN = 400,
  OPEN_GUEST = 60,
  AHEAD = 300,
  GUESTS = 120,
  ALL_GUESTS = 5000,
  MOVES = 1500,
  DEALS = 100,
  DEALS_HERE = 1000,
  FINISHES = 60,
  LUCKY = 30,
  IDLE = 180 * DAY,
  ALL = 250;
const AWAY = 5 * MINUTE,
  GRACE = 10000,
  LAG = 5000; // time away from a daily counts, up to AWAY
export const dayNo = k => (typeof k === 'string' ? dayNumber(k) : NaN);
const dayKey = n => utcDay(n * DAY);
export const answer = (list, k) => list[dailyPlace(k, list.length)];

/** Replay a run. Returns { misses, hints, finds, total } or throws Refuse. */
export function judge(sol, ms, log, wall, floor = 500, day = '') {
  const n = sol.length;
  if (!Number.isInteger(ms) || !Array.isArray(log) || log.length > MOVES_MOST) throw new Refuse('bad run');
  if (ms < floor * n) throw new Refuse('too fast');
  if (ms > wall + 4000) throw new Refuse('clock');
  let last = 0,
    first = 0,
    misses = 0,
    hints = 0,
    finds = 0;
  const found = new Set();
  for (const e of log) {
    if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] < last || e[0] > ms + 50) throw new Refuse('bad run');
    last = e[0];
    if (e[1] === 'h') hints++;
    else if (e[1] === 'f') finds++;
    else if (e[1] === 'p' && Number.isInteger(e[2]) && e[2] >= 0 && e[2] < n * n) {
      const row = Math.floor(e[2] / n);
      if (colOf(sol, row) === e[2] % n) {
        if (!found.size) first = e[0];
        found.add(row);
      } else misses++;
    } else throw new Refuse('bad run');
  }
  if (found.size !== n) throw new Refuse('not solved');
  if (ms - last > 2000 || last - first < 100 * (n - 1)) throw new Refuse('bad run'); // the clock stops on the last Pepper, and nobody finds them all at once
  return { n, misses, hints, finds, total: ms + penalty(day, { misses, hints, finds }) };
}

/** Can all these levels have been played by one person, one after another? Each: { from: when it was opened, ms: how long it took }. Whatever was opened since a moment has to fit between then and now. */
export function fits(list, now) {
  let sum = 0;
  for (const { from, ms } of [...list].sort((a, b) => b.from - a.from)) {
    sum += ms;
    if (sum > now - from + LAG) return false;
  }
  return true;
}
const isMove = e =>
  Array.isArray(e) &&
  Number.isInteger(e[0]) &&
  e[0] >= 0 &&
  ((e.length === 2 && (e[1] === 'h' || e[1] === 'f')) ||
    (e.length === 3 && e[1] === 'p' && Number.isInteger(e[2]) && e[2] >= 0 && e[2] < 100));
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && (a[2] ?? null) === (b[2] ?? null); // a hint has no square, and the database keeps that as null
/** Does a run look like a person's? Returns why not, or null. Odd runs are kept, but only their player sees them. `seen`: how many moves came in before the finish. */
export function oddity({ sol, ms, log, total, seen, others = [] }) {
  const n = sol.length,
    at = new Map();
  for (const [t, k, c] of log) if (k === 'p' && colOf(sol, Math.floor(c / n)) === c % n && !at.has(c)) at.set(c, t);
  if (seen < log.length / 2) return 'unseen';
  if (ms < 1000 * n) return 'fast';
  const T = [...at.values()],
    gaps = T.slice(1).map((t, i) => t - T[i]),
    mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (n > 5 && Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length) < mean * 0.1) return 'even'; // people speed up and slow down, scripts tick
  if (others.length > 9 && ms < 2500 * n && total < 0.35 * [...others].sort((a, b) => a - b)[others.length >> 1])
    return 'ahead';
  return null;
}

const slips = r => !!r && ['misses', 'hints', 'finds'].every(k => Number.isInteger(r[k]) && r[k] >= 0 && r[k] < 1e4);
export function board({
  sql,
  days,
  levels = async () => [],
  before = new Map(),
  salt = '',
  now = () => Date.now(),
  session = async () => null,
  since = '9999-12-31',
  watched = '9999-12-31',
  depths = [],
  list = [],
  keep = 0,
  min,
  duels: open,
  tops = lists({ sql, now }),
}) {
  // keep: how long, in milliseconds, a leaderboard may be shown again to players without an account before it's made anew
  const limit = limiter({ sql, salt, now }),
    stamp = (t = now()) => new Date(t).toISOString(),
    live = day => day >= since;
  const reviews = review({ sql, levels, now, depths, salt }),
    box = chests({ sql, now, list }),
    own = books({ sql, now, list, box }),
    single = (what, fn) => alone({ sql, salt, now }, what, fn);
  const puzzles = new Map(); // a day's puzzle never changes, so each is read once
  const puzzleOf = async day => {
    if (!puzzles.has(day)) {
      const [p] = await sql`select n, r, s, t from dailies where day = ${day}::date`;
      if (!p) return null;
      if (puzzles.size > 20) puzzles.clear();
      puzzles.set(day, p);
    }
    return puzzles.get(day);
  };
  async function puzzle(day) {
    // made when somebody first asks for it, so nobody can read it ahead of time
    let p = await puzzleOf(day);
    if (p) return p;
    const [n, tier] = plan(dayNo(day));
    for (let i = 0; i < 40 && p?.t !== tier; i++) p = generate({ n, tier, seed: randomBytes(16).toString('hex') });
    await sql`insert into dailies (day, n, r, s, t) values (${day}::date, ${p.n}, ${p.r}, ${String(p.s)}, ${p.t}) on conflict do nothing`;
    return puzzleOf(day); // two first requests: one of them won
  }
  const runOf = async (pid, day) =>
    (
      await sql`select extract(epoch from at)::float8 * 1000 as at, turn, trail from runs where pid = ${pid} and day = ${day}::date`
    )[0];
  /** Adds moves to a run's trail. What has arrived can't be changed or taken back. may: a promise that has to come true before anything is written. was: the run with its whole trail, when it has just been read. */
  async function follow(pid, day, from, moves, { may, was } = {}) {
    for (let tries = 0; tries < 4; tries++) {
      const [[run]] =
        !tries && was
          ? [
              [
                {
                  ...was,
                  have: was.trail.length,
                  last: was.trail.at(-1),
                  part: was.trail.slice(from, from + moves.length),
                },
              ],
            ]
          : await Promise.all([
              sql`select extract(epoch from at)::float8 * 1000 as at, turn, jsonb_array_length(trail) as have, trail->-1 as last, (select coalesce(jsonb_agg(e order by i), '[]') from jsonb_array_elements(trail) with ordinality x(e, i) where i > ${from}::int and i <= ${from + moves.length}::int) as part from runs where pid = ${pid} and day = ${day}::date`,
              may,
            ]); // only what is needed: a whole trail is long, and the database gives away only so much
      if (!run) throw new Refuse('not started');
      const { have, part } = run;
      if (from > have) return run;
      const more = moves.slice(have - from);
      if (!part.every((e, i) => same(moves[i], e))) throw new Refuse('changed');
      if (!more.length) return run;
      if (have + more.length > MOVES_MOST) throw new Refuse('bad run');
      let last = run.last?.[0] ?? 0;
      for (const e of more) {
        if (e[0] < last || e[0] > now() - run.at + 4000) throw new Refuse('clock');
        last = e[0];
      }
      const add = more.map(([t, k, c]) => [t, k, c ?? null, now()]);
      if (
        (
          await sql`update runs set trail = trail || ${JSON.stringify(add)}::jsonb where pid = ${pid} and day = ${day}::date and jsonb_array_length(trail) = ${have} returning 1 as ok`
        ).length
      )
        return { ...run, have: have + add.length, last: add.at(-1) };
    }
    throw new Refuse('busy', 503);
  }
  const who = key => {
    if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) throw new Refuse('bad key');
    return hash('player:' + key);
  };
  const near = k => {
    const d = dayNo(k) - Math.floor(now() / DAY);
    if (!(Math.abs(d) <= 1)) throw new Refuse('not today');
    return k;
  }; // it is "today" somewhere
  /** What others see of a player, see showcase() in chests.js. It is worked out when the game is saved and kept. Only when that is too long ago, the parts of the saved game it needs are read again. */
  async function show(pid) {
    const [a] =
      await sql`select p.pid, p.levels, p.luck, p.old, p.steps, p.snow, p.kept, p.jar, a.rev, a.boss, (select jsonb_object_agg(k, a.save->k) from unnest(array['jar', 'packs', 'picks', 'cards', 'stars', 'daily', 'late', 'won', 'rushed', 'naps', 'rushBest']) k) as save, extract(epoch from a.at)::float8 * 1000 as at, extract(epoch from p.at)::float8 * 1000 as since from players p join accounts a on a.pid = p.pid where p.pid = ${pid}`;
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
    if (!a) throw new Refuse('Pepper can’t find that player any more.', 404);
    const me = a.pid === pid,
      near = me ? as !== 'anybody' : a.pals,
      { own, shiny, fav, naps, rush, found, wear, card } = box.stale(a.shown, a.levels) ? await show(a.pid) : a.shown;
    if (!near && a.closed) return { name: a.name, near, closed: true, ...(found && { wear }) };
    const [how, ever, days, [duel]] = await Promise.all([
      solvedHow(sql, a.pid),
      a.points ? tops.ever(a.pid) : { perfect: 0, points: 0, rank: 0 },
      near ? sql`select day::text as day from scores where pid = ${a.pid} and odd is null` : [],
      // the 1v1s between these two, and who won the last five, the newest first
      !near || me || !open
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
      : await sql`select p.pid, p.name, p.levels, a.shown - 'own' - 'shiny' - 'found' as shown from players p join accounts a on a.pid = p.pid where p.name in (select value from jsonb_array_elements_text(${JSON.stringify(rows.map(r => r.name))}::jsonb))`;
    return new Map(
      await Promise.all(
        all.map(async a => {
          const { head, wear } = box.stale(a.shown, a.levels) ? await show(a.pid) : a.shown;
          return [a.name, { ...(head && { fav: head }), ...(wear && { wear }) }];
        }),
      ),
    );
  }
  const circle = friends({ sql, now, limit, favourites, salt, single });
  const duels = races({ sql, now, limit, favourites, salt }),
    runs = hardcore({ sql, now, limit, monday: () => tops.monday(Math.floor(now() / DAY)), oddity });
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
  /** A list as one player gets it: without anybody's real id, but with the one this player knows them by. */
  const known = (rows, pid) =>
      rows.map(({ pid: them, ...r }) => ({ ...r, ...(pid && them !== pid && { id: pairId(salt, pid, them) }) })),
    seenBy = (j, pid) => ({ ...j, rows: known(j.rows, pid), ...(j.near && { near: known(j.near, pid) }) });
  const table = async (day, span, pid, ring, v2) => seenBy(await (v2 ? boards : ranking)(day, span, pid, ring), pid);
  /** The answer to a finished daily: the list, and the player's own time with everything that was added to it, so the game can show the same one. */
  const timed = async (day, pid) => {
    const [t, [s]] = await Promise.all([
      table(day, 'day', pid),
      sql`select total from scores where pid = ${pid} and day = ${day}::date`,
    ]);
    return { ok: true, ...t, ...(s && { total: s.total }) };
  };
  const thisWeek = d => {
    const today = Math.floor(now() / DAY);
    return tops.monday(Math.abs(d - today) <= 1 ? today : d);
  }; // weeks start on Monday at midnight UTC. Whoever asks for today means the week that is on now, also where it is still Sunday or already Monday
  /** The lists as the game shows them now: most points first. 'last' is how last week ended among friends: the first three and the player who looks. */
  async function boards(day, span, pid, ring = null) {
    const d = dayNo(day);
    if (span !== 'all' && !(Math.abs(d - now() / DAY) <= 4000)) throw new Refuse('bad day');
    const tell = async ({ rows, near = [], of }, more) => {
      const me = rows.find(r => r.me),
        fav = await favourites([...rows, ...near].filter(r => r.name)),
        row = ({ rank, pid, name, me, held, at, gone, slips, misses, hints, finds, ...r }) => ({
          rank,
          pid,
          name,
          me,
          ...r,
          ...fav.get(name),
        }),
        own = me && row(me);
      if (own) {
        delete own.pid;
        delete own.name;
        delete own.me;
        delete own.fav;
        delete own.wear;
      }
      return {
        rows: rows.filter(r => r.name).map(row),
        near: near.map(row),
        me: me ? { ...own, named: !!me.name, ...(me.held && { held: true }) } : null,
        of,
        ...more,
      };
    };
    if (span === 'day') {
      const l = await (ring ? tops.friends({ pid, day, ring }) : tops.day({ pid, day }));
      return tell({
        of: l.of,
        rows: l.rows.map(r => ({
          ...r,
          ...(r.total != null && {
            extra: r.slips,
            perfect: !r.slips,
            points: dayPoints({ misses: Math.ceil(r.slips / HINT), hints: 0, finds: 0 }),
          }),
        })),
      });
    }
    if (span === 'all') return tell(await tops.points({ pid, monday: EVER, ring }));
    const monday = thisWeek(d),
      ends = (dayNo(monday) + 7) * DAY;
    if (span === 'best') return tell(await tops.points({ pid, monday, ring }), { ends });
    if (span === 'hard') return tell(await tops.hard({ pid, monday, ring }), { ends });
    if (!ring) throw new Refuse('bad request');
    const back = n => dayKey(dayNo(monday) - n * 7),
      [l, was] = await Promise.all([1, 2].map(n => tops.points({ pid, monday: back(n), ring }))),
      j = await tell(
        { of: l.of, rows: l.rows.filter((r, i) => (i < 3 && r.points > 0) || r.me) },
        { ends: ends - 7 * DAY },
      );
    return { ...j, me: { ...j.me, before: was.rows.find(r => r.me)?.points || 0 } };
  }
  async function ranking(day, span, pid, ring = null) {
    if (span === 'all') return listed(await tops.best({ pid, ring }));
    const d = dayNo(day);
    if (!Number.isFinite(d) || Math.abs(d - now() / DAY) > 4000) throw new Refuse('bad day');
    if (span === 'best') {
      const monday = thisWeek(d);
      return { ...(await listed(await tops.best({ pid, monday, ring }))), ends: (dayNo(monday) + 7) * DAY };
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
      to = span !== 'day' ? dayKey(dayNo(from) + 6) : day,
      rows = await sql`
      with t as (select s.pid, p.name, count(*)::int as days, sum(s.total)::int as total, round(sum(case when s.day >= ${DEAR}::date then ${HINT}::int * (s.misses + s.hints) + ${FIND}::int * s.finds else ${SLIP}::int * (s.misses + s.hints + s.finds) end) / 20000)::int as helps, max(s.at) as at, bool_or(s.odd is not null or p.odd = 'hidden') as held
                 from scores s join players p on p.pid = s.pid where s.day between ${from}::date and ${to}::date and (${ring}::jsonb is null or p.pid in (select value from jsonb_array_elements_text(${ring}::jsonb))) and (p.name is not null and s.odd is null and p.odd is distinct from 'hidden' or p.pid = ${pid}) group by s.pid, p.name),
           r as (select *, row_number() over (order by days desc, total, at)::int as rank, count(*) over ()::int as of from t)
      select rank, of, pid, name, days, total, helps, held, pid = ${pid} as me from r where rank <= ${ring ? ALL : 50}::int or pid = ${pid} order by rank`;
    return tell(rows, rows[0]?.of || 0);
  }
  const closed = async (a, day) =>
    a && (await sql`select 1 from hits where k = ${goneKey(salt, a.email, day)}`).length > 0;
  /** A new player without an account. There are only so many a day, from one address and in all, and of those that haven't come back for half a year only the seeds of their packs stay. */
  async function guest(req, account) {
    if (account) return;
    await limit(req, 'guest', DAY, GUESTS, { parts: 3 });
    const n = await limit(null, 'guests', DAY, ALL_GUESTS, {
      why: 'Pepper has met so many new players today. Please try again tomorrow.',
    });
    if (n % 50 !== 1) return;
    const old = stamp(now() - IDLE),
      idle = JSON.stringify(
        (
          await sql`select pid from players p where p.at < ${old}::timestamptz and not exists (select 1 from accounts a where a.pid = p.pid) and not exists (select 1 from runs r where r.pid = p.pid and r.at > ${old}::timestamptz) and not exists (select 1 from plays r where r.pid = p.pid and r.at > ${old}::timestamptz)
      and (p.luck is null or exists (select 1 from runs r where r.pid = p.pid) or exists (select 1 from plays r where r.pid = p.pid) or exists (select 1 from scores r where r.pid = p.pid)) limit 500`
        ).map(p => p.pid),
      );
    if (idle === '[]') return;
    await sql`delete from plays where pid in (select value from jsonb_array_elements_text(${idle}::jsonb))`;
    await sql`delete from scores where pid in (select value from jsonb_array_elements_text(${idle}::jsonb))`;
    await sql`delete from runs where pid in (select value from jsonb_array_elements_text(${idle}::jsonb))`;
    await sql`delete from players p where luck is null and pid in (select value from jsonb_array_elements_text(${idle}::jsonb)) and not exists (select 1 from accounts a where a.pid = p.pid)`;
  }
  /** Before a player's first seeds: is there such a player, and may this address have more of them? */
  async function lucky(pid, req, account) {
    const [p] = await sql`select luck is not null as has from players where pid = ${pid}`;
    if (!account && !p?.has) await limit(req, 'luck', DAY, LUCKY, { parts: 3 });
    if (!p) {
      await guest(req, account);
      await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
    }
  }
  async function counted({ pid, account, list }) {
    // finished levels: [{ i, ms, log }]
    if (!Array.isArray(list) || !list.length || list.length > LEVELS_AT_ONCE) throw new Refuse('bad run');
    const at = now(); // one moment for the whole request, also around midnight
    const answers = await levels(),
      run = (sol, v) => judge(sol, v.ms, v.log, Infinity),
      good = new Map(),
      later = [],
      quota = by => limit(null, 'solves:' + inbox(account.email), DAY, Infinity, { by, at }),
      asked = JSON.stringify([...new Set(list.map(v => v?.i).filter(i => Number.isInteger(i) && answers[i]))]);
    const [[{ c }], had, opened, done] = await Promise.all([
      // how many are done, which of these, and for the server's clock when these were opened and what else was played since yesterday
      sql`select count(*)::int as c from solves where pid = ${pid}`,
      sql`select lvl from solves where pid = ${pid} and lvl in (select value::int from jsonb_array_elements_text(${asked}::jsonb))`,
      sql`select lvl, extract(epoch from at)::float8 * 1000 as at from plays where pid = ${pid} and lvl in (select value::int from jsonb_array_elements_text(${asked}::jsonb))`,
      sql`select ms, extract(epoch from opened)::float8 * 1000 as from from solves where pid = ${pid} and opened is not null and at > ${stamp(at - DAY)}::timestamptz`,
    ]);
    const one = (sol, v) => ({ ...run(sol, v), way: wayOf(sol, v.log, colOf) }),
      either = v => {
        try {
          return one(answers[v.i], v);
        } catch (e) {
          if (!(e instanceof Refuse) || !before.has(v.i)) throw e;
          return one(before.get(v.i), v);
        }
      }; // 1.9.0 gave levels 50 to 200 new boards, and 2.9.0 the ones from 201 on. A solve of the old one still counts: it may have waited for a connection, or come from an older copy of the game
    for (const v of [...list].sort((a, b) => a?.i - b?.i))
      try {
        // one bad entry doesn't hold up the others
        if (!Number.isInteger(v?.i) || !answers[v.i] || good.has(v.i)) continue;
        if (v.i >= c + good.size + AHEAD) {
          later.push(v.i);
          continue;
        } // levels open one after another, so the far ones can't come first
        const r = either(v),
          first = slips(v.prior) && levelPoints(v.i, v.prior) < levelPoints(v.i, r) ? v.prior : r,
          { misses, hints, finds } = first; // prior: how it went the first time, when that was offline and brought nothing. The first go is the one that counts
        good.set(v.i, {
          lvl: v.i,
          points: levelPoints(v.i, first),
          ms: Math.min(v.ms, 2e9),
          n: r.n,
          misses,
          hints,
          finds,
          way: r.way,
        });
      } catch (e) {
        if (!(e instanceof Refuse)) throw e;
      }
    for (const { lvl } of had) good.delete(lvl); // already counted: costs nothing
    const missed = [];
    if (good.size) {
      // the server's clock: opened here, and time enough for all of them
      const from = new Map(opened.map(p => [p.lvl, p.at]));
      for (const [i, v] of good) {
        const t = from.get(i),
          wall = t == null ? 0 : at - t;
        if (wall < 500 * v.n) {
          if (stamp(at).slice(0, 10) >= watched) {
            good.delete(i);
            missed.push(i);
          }
          continue;
        }
        v.ms = Math.min(v.ms, wall);
        const me = { from: t, ms: v.ms };
        if (!fits([...done, me], at)) {
          good.delete(i);
          later.push(i);
          continue;
        }
        done.push(me);
        v.opened = stamp(t);
      }
    }
    const tried = good.size;
    if (good.size) {
      // counted before saving, so many requests at once can't slip past
      const over = (await quota(good.size)) - A_DAY;
      if (over >= good.size) {
        await quota(-good.size);
        throw new Refuse('That is a lot of levels for one day. The rest will count tomorrow.', 429);
      }
      if (over > 0)
        for (const i of [...good.keys()].slice(-over)) {
          good.delete(i);
          later.push(i);
        }
    }
    const added =
      await sql`insert into solves (pid, lvl, points, ms, misses, hints, finds, at, opened, way) select ${pid}, x.lvl, x.points, x.ms, x.misses, x.hints, x.finds, ${stamp(at)}::timestamptz, x.opened, x.way from jsonb_to_recordset(${JSON.stringify([...good.values()])}::jsonb) as x(lvl int, points int, ms int, misses int, hints int, finds int, opened timestamptz, way jsonb)
              on conflict (pid, lvl) do nothing returning lvl`; // the first solve counts: by the second, the answer is known
    if (tried > added.length) await quota(added.length - tried); // give back what another request had already saved, or didn't fit
    const [[p], ever] = await Promise.all([
      tally(sql, pid),
      tops.ever(pid),
      added.length ? reviews.check(pid) : null,
      added.length
        ? sql`delete from plays where pid = ${pid} and lvl in (select value::int from jsonb_array_elements_text(${JSON.stringify(added.map(a => a.lvl))}::jsonb))`
        : null,
    ]);
    return { ok: true, counted: added.length, later, missed, points: ever.points, levels: p.levels };
  }
  const doing = {
    async start({ pid, day, account }, req) {
      near(day);
      if (live(day)) throw new Refuse('update');
      const t = now() / DAY - dayNo(day);
      if (t < -14 / 24 || t > 1.5) throw new Refuse('not today'); // from the first place on Earth where the day begins to the last where it ends
      if (await runOf(pid, day)) return { ok: true };
      await guest(req, account);
      await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
      await sql`insert into runs (pid, day, at) values (${pid}, ${day}::date, ${new Date(now()).toISOString()}::timestamptz) on conflict do nothing`; // the first start is the one that counts
      return { ok: true };
    },
    async deal({ pid, day, account }, req) {
      // today's puzzle, and the start of its clock. Every player gets it turned and coloured their own way, so a board can't be copied across
      const t = now() / DAY - dayNo(day);
      if (!(t >= -14 / 24) || !live(day)) throw new Refuse('not today');
      let [run, shut] = await Promise.all([
        runOf(pid, day),
        closed(account, day),
        puzzleOf(day),
        limit(req, 'deal', DAY, DEALS_HERE, { parts: 3 }).then(() => limit(null, 'deal:' + pid, DAY, DEALS)),
      ]);
      const p = await puzzle(day);
      if (
        !run &&
        t <= 1.5 &&
        !shut &&
        (await guest(req, account).then(
          () => true,
          e => {
            if (e instanceof Refuse) return false;
            throw e;
          },
        ))
      ) {
        /* on a day with too many new players the puzzle still comes, only without a clock */ if (!account)
          await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
        [run] =
          await sql`insert into runs (pid, day, at, turn) values (${pid}, ${day}::date, ${stamp()}::timestamptz, ${nextTurn(0, p.n)}) on conflict do nothing returning extract(epoch from at)::float8 * 1000 as at, turn, trail`;
        run ??= await runOf(pid, day);
      }
      const { n, r } = turned(p, run?.turn || 0);
      return { ok: true, n, r, t: p.t, trail: (run?.trail || []).map(([t, k, c]) => (k === 'p' ? [t, k, c] : [t, k])) };
    },
    async move({ pid, day, from, moves }) {
      // guesses and hints, as they happen
      near(day);
      if (
        !live(day) ||
        !Number.isInteger(from) ||
        from < 0 ||
        !Array.isArray(moves) ||
        moves.length > MOVES_AT_ONCE ||
        !moves.every(isMove)
      )
        throw new Refuse('bad run');
      return {
        ok: true,
        have: (await follow(pid, day, from, moves, { may: limit(null, 'moves:' + pid, DAY, MOVES) })).have,
      };
    },
    async finish({ pid, day, ms, log, ago, account }) {
      near(day);
      let [run, shut, had] = await Promise.all([
        runOf(pid, day),
        closed(account, day),
        live(day) ? sql`select 1 from scores where pid = ${pid} and day = ${day}::date` : [],
        live(day) && puzzleOf(day),
        limit(null, 'finish:' + pid, DAY, FINISHES),
      ]);
      if (!run) throw new Refuse('not started');
      if (shut) throw new Refuse('already played');
      if (live(day)) {
        if (had.length) return timed(day, pid);
        if (!Array.isArray(log) || log.length > MOVES_MOST || !log.every(isMove)) throw new Refuse('bad run');
        const p = turned(await puzzle(day), run.turn),
          seen = run.trail.length;
        if (seen > log.length) throw new Refuse('changed'); // moves left out
        const r = judge(p.s, ms, log, now() - run.at, 800, day);
        let all;
        [run, all] = await Promise.all([
          follow(pid, day, 0, log, { was: run }),
          sql`select s.total from scores s join accounts a on a.pid = s.pid where s.day = ${day}::date and s.odd is null`,
        ]);
        const end = run.last[3];
        r.total += Math.round(Math.max(0, Math.min(AWAY, end - run.at - ms - LAG))); // our clock, from the deal to the last guess
        const others = all.map(s => s.total),
          odd = oddity({ sol: p.s, ms, log, total: r.total, seen, others });
        await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at, odd, way) values (${pid}, ${day}::date, ${ms}, ${r.misses}, ${r.hints}, ${r.finds}, ${r.total}, ${stamp(end)}::timestamptz, ${odd}, ${JSON.stringify(wayOf(p.s, log, colOf))}::jsonb) on conflict do nothing`;
        await tally(sql, pid);
        return timed(day, pid);
      }
      const wall = now() - run.at,
        r = judge(answer(await days(), day), ms, log, wall, 800, day);
      const away = Number.isFinite(ago) ? wall - ms - GRACE - Math.max(0, ago) : 0;
      r.total += Math.round(Math.max(0, Math.min(AWAY, away))); // "ago": how long the finished run waited for a connection; older copies of the game don't say
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at) values (${pid}, ${day}::date, ${ms}, ${r.misses}, ${r.hints}, ${r.finds}, ${r.total}, ${new Date(now() - Math.min(Math.max(0, wall - ms), Math.max(0, Number(ago) || 0))).toISOString()}::timestamptz) on conflict do nothing`; // stamped when it was finished, not when it arrived
      await tally(sql, pid);
      return timed(day, pid);
    },
    async open({ pid, lvl, account }, req) {
      // a level is on the screen: its clock starts now, and the first time counts
      if (!Number.isInteger(lvl) || !(await levels())[lvl]) throw new Refuse('bad level');
      if (!account && !(await sql`select 1 from players where pid = ${pid}`).length) {
        await guest(req, account);
        await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
      }
      await Promise.all([
        sql`insert into plays (pid, lvl, at) select ${pid}, ${lvl}::int, ${stamp()}::timestamptz where not exists (select 1 from solves where pid = ${pid} and lvl = ${lvl}::int) on conflict do nothing`,
        sql`delete from plays where pid = ${pid} and lvl in (select lvl from plays where pid = ${pid} order by at desc offset ${account ? OPEN : OPEN_GUEST}::int)`,
      ]);
      return { ok: true };
    },
    async solve(b) {
      if (!b.account) throw new Refuse('signed out', 401);
      return single('solve:' + b.pid, () => counted(b));
    }, // one request after another, or two at once could both use the same time
    async chest({ pid, seed, log, own, account }, req) {
      // seeds for the next chests
      await lucky(pid, req, account);
      return box.hand(pid, seed, log, own === true, !account);
    },
    async packs({ pid, log, account }, req) {
      // seeds for the next five-card packs, free packs, and the treats brought along
      if (!account) {
        await lucky(pid, req, account);
        return box.deal(pid, log);
      }
      let [d, l] = await Promise.all([box.deal(pid, log), own.look(pid)]);
      if (!l.ready) l = await own.look(pid);
      /* its secret was only made just now */ if (packsIn(l.log) > packsIn(log)) d = await box.deal(pid, l.log);
      return { ...d, log: l.log, more: l.more }; // an account's packs are written down here, so the phone gets the log, too
    },
    async report({ pid, account, who: name, what }, req) {
      // a player is known to others by nickname, so that is what comes in. Nothing happens by itself: somebody looks at it
      if (typeof name !== 'string' || !name || name.length > SENT_NAME_MOST || !['name', 'other'].includes(what))
        throw new Refuse('bad request');
      await limit(req, 'report', DAY, 10, { parts: 3 });
      await limit(null, 'report:' + pid, DAY, 10);
      const [p] = await sql`select p.pid from players p join accounts a on a.pid = p.pid where p.name = ${name}`;
      if (!p) throw new Refuse('Pepper can’t find that player any more.', 404);
      if (p.pid === pid) throw new Refuse('That’s you!');
      if (!(await sql`select 1 from players where pid = ${pid}`).length) {
        await guest(req, account);
        await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
      }
      await sql`insert into reports (pid, by, what, name, at) values (${p.pid}, ${pid}, ${what}, ${name}, ${stamp()}::timestamptz) on conflict (pid, by) do update set what = excluded.what, name = excluded.name, at = excluded.at, done = false where reports.name <> excluded.name`;
      return { ok: true }; // the same one again changes nothing, a new nickname can be reported anew
    },
    async trouble({ account, what, about, text = '' }, req) {
      // something is wrong with the game. From a guest only what was picked, without anything that says who it was
      if (
        !TROUBLE_KINDS.includes(what) ||
        typeof about !== 'string' ||
        !/^\d{1,4}\.\d{1,4}\.\d{1,4} \d{1,5}x\d{1,5} [A-Z][a-z]{1,9} [A-Za-z]{1,9}$/.test(about) ||
        typeof text !== 'string' ||
        text.length > TROUBLE_TEXT_MOST ||
        (text && !account)
      )
        throw new Refuse('bad request');
      await limit(req, 'trouble', DAY, 5, { parts: 3 });
      await limit(null, 'troubles', DAY, 200);
      await sql`delete from troubles where at < ${stamp(now() - 180 * DAY)}::timestamptz`;
      await sql`insert into troubles (id, pid, what, about, text, at) values (${randomBytes(32).toString('hex')}, ${account ? account.pid : null}, ${what}, ${about}, ${text}, ${stamp()}::timestamptz)`;
      return { ok: true };
    },
    ...circle.doing,
    ...(open && duels.doing),
    /* 1v1 */ ...runs.doing,
    /* hardcore */ review: reviews.list,
    judge: reviews.act,
    async leave({ pid }) {
      // erased on a device without an account. The last two days stay, unnamed, so erasing is not a second go
      const keep = dayKey(Math.floor(now() / DAY) - 1);
      await sql`delete from scores where pid = ${pid} and day < ${keep}::date`;
      await sql`delete from runs where pid = ${pid} and day < ${keep}::date`;
      await sql`delete from players p where pid = ${pid} and not exists (select 1 from accounts a where a.pid = p.pid) and not exists (select 1 from runs r where r.pid = p.pid)`;
      return { ok: true };
    },
  };
  const kept = new Map(),
    span = q => (['best', 'week', 'all', 'last', 'hard'].includes(q) ? q : 'day');
  return {
    GET: handler(async req => {
      const q = new URL(req.url).searchParams,
        key = req.headers.get(HEADERS.guestKey),
        v2 = q.get('v') === '2',
        what = /^(last|hard)$/.test(span(q.get('span'))) && !v2 ? 'day' : span(q.get('span')),
        day = q.get('day'),
        book = q.has('book'),
        friends = q.get('of') === 'friends';
      // Without an account nobody is on the week's list or the one of all time, so everybody without one gets the same answer
      const same =
          keep &&
          !book &&
          what !== 'week' &&
          !friends &&
          (what !== 'day' || !key) &&
          !/(?:^|;\s*)pd=/.test(req.headers.get('cookie') || '') &&
          !req.headers.get('authorization') &&
          `${v2 ? 2 : 1} ${what} ${what === 'all' ? '' : day}`,
        mine = key ? who(key) : '',
        had = same && kept.get(same);
      if (had && had.at > now() - keep) return seenBy(had.j, mine);
      const [a] = await Promise.all([
        same ? null : session(req),
        limit(req, 'read', MINUTE, 90).then(() => book && limit(req, 'book', 60 * MINUTE, 300)),
      ]);
      if (same) {
        const j = await (v2 ? boards : ranking)(day, what, '');
        if (kept.size > 50) kept.clear();
        kept.set(same, { at: now(), j });
        return seenBy(j, mine);
      }
      if (book) return cardbook(q.get('book'), a?.pid, q.get('as'));
      if (friends) {
        if (!a) throw new Refuse('signed out', 401);
        return table(day, what, a.pid, await circle.ring(a.pid), v2);
      }
      return table(day, what, a ? a.pid : mine, null, v2);
    }, min),
    POST: handler(async req => {
      const b = await readBody(req, MAX_BODY);
      if (typeof b.do !== 'string' || !Object.hasOwn(doing, b.do)) throw new Refuse('bad request');
      const first =
        b.do === 'move'
          ? limit(req, 'move', MINUTE, 200)
          : b.do === 'race' || b.do === 'rivals'
            ? limit(req, 'race', MINUTE, 400)
            : limit(req, 'write', MINUTE, 40); // a guess is a request of its own
      const [a] = await Promise.all([b.do === 'leave' ? null : session(req), first]);
      return doing[b.do]({ ...b, account: a, pid: a ? a.pid : who(b.key) }, req); // leaving only ever touches the device's own key, never an account
    }, min),
    OPTIONS: options,
  };
}
