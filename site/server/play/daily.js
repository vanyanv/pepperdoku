// The daily. Everybody gets the same puzzle, turned their own way. A time counts when the run was started here, the moves replay to the right answer, and the clock adds up.
import { DAY_MS } from '../../../game/lib/dates.js';
import { MOVES_AT_ONCE, MOVES_MOST } from '../../../game/rules/limits.js';
import { nextTurn, turned } from '../../../game/rules/turned-board.js';
import { Refuse, badRun } from '../lib/errors.js';
import { hasMark, playedKey } from '../lib/marks.js';
import { addUpPoints } from '../players/scores.js';
import { numberOfDay } from '../lib/iso-time.js';
import { dailyRuns } from './daily-runs.js';
import { CLOSES, FASTEST_ROW, LAG, OPENS, countedAway, isMove, judge, oddity, wayOf } from './judge.js';
import { oldDailies } from './old-dailies.js';
import { createPuzzles } from './puzzles.js';

/** How often a day: moves that are sent, puzzles for one player, puzzles for one address, finished dailies. */
const MOVES = 1500,
  DEALS = 100,
  DEALS_HERE = 1000,
  FINISHES = 60;

/**
 * since: from this day on the server deals the puzzle and hears every guess. days: gives the answers of the days before.
 * leaderboard: the answers of the leaderboards. hidden: see friends/hidden-from.js. guests: see players/guests.js.
 */
export function daily({ sql, salt, now, stamp, limit, since, days, guests, leaderboard, hidden }) {
  const { puzzleOf, puzzle } = createPuzzles({ sql }),
    { runOf, follow } = dailyRuns({ sql, now }),
    isDealt = day => day >= since,
    old = oldDailies({ sql, now, stamp, days, guests, runOf });
  /** It is "today" somewhere. */
  const needToday = day => {
    if (!(Math.abs(numberOfDay(day) - Math.floor(now() / DAY_MS)) <= 1)) throw new Refuse('not today');
  };
  /** Has somebody with this mailbox already had their go at this day, on an account that is gone? */
  const isShut = async (account, day) => account && hasMark(sql, playedKey(salt, account.email, day));
  /** The answer to a finished daily: the list, and the player's own time with everything that was added to it, so the game can show the same one. */
  const timed = async (day, pid) => {
    const [list, [mine]] = await Promise.all([
      leaderboard
        .answer(day, 'day', pid)
        .then(answer => hidden.withoutHiders(answer, pid))
        .then(answer => leaderboard.seenBy(answer, pid)),
      sql`select total from scores where pid = ${pid} and day = ${day}::date`,
    ]);
    return { ok: true, ...list, ...(mine && { total: mine.total }) };
  };
  /** Checks a finished run against everything that was heard of it, and writes its time down. */
  async function write({ pid, day, ms, log, run }) {
    if (!Array.isArray(log) || log.length > MOVES_MOST || !log.every(isMove)) throw badRun();
    const p = turned(await puzzle(day), run.turn),
      seen = run.trail.length;
    if (seen > log.length) throw new Refuse('changed'); // moves left out
    const r = judge(p.s, ms, log, now() - run.at, FASTEST_ROW, day);
    const [heard, all] = await Promise.all([
      follow(pid, day, 0, log, { was: run }),
      sql`select s.total from scores s join accounts a on a.pid = s.pid where s.day = ${day}::date and s.odd is null`,
    ]);
    const end = heard.last[3];
    r.total += countedAway(end - run.at - ms - LAG); // our clock, from the deal to the last guess
    const others = all.map(s => s.total),
      odd = oddity({ sol: p.s, ms, log, total: r.total, seen, others });
    await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at, odd, way) values (${pid}, ${day}::date, ${ms}, ${r.misses}, ${r.hints}, ${r.finds}, ${r.total}, ${stamp(end)}::timestamptz, ${odd}, ${JSON.stringify(wayOf(p.s, log))}::jsonb) on conflict do nothing`;
  }
  return {
    /** The start of a daily from before the server dealt them. */
    async start({ pid, day, account }, req) {
      needToday(day);
      if (isDealt(day)) throw new Refuse('update');
      return old.start({ pid, day, account }, req);
    },
    /** Today's puzzle, and the start of its clock. Every player gets it turned and coloured their own way, so a board can't be copied across. */
    async deal({ pid, day, account }, req) {
      const t = now() / DAY_MS - numberOfDay(day);
      if (!(t >= OPENS) || !isDealt(day)) throw new Refuse('not today');
      let [run, shut] = await Promise.all([
        runOf(pid, day),
        isShut(account, day),
        puzzleOf(day),
        limit(req, 'deal', DAY_MS, DEALS_HERE, { parts: 3 }).then(() => limit(null, 'deal:' + pid, DAY_MS, DEALS)),
      ]);
      const p = await puzzle(day);
      if (
        !run &&
        t <= CLOSES &&
        !shut &&
        (await guests.count(req, account).then(
          () => true,
          e => {
            if (e instanceof Refuse) return false;
            throw e;
          },
        ))
      ) {
        // on a day with too many new players the puzzle still comes, only without a clock
        if (!account) await guests.add(pid);
        [run] =
          await sql`insert into runs (pid, day, at, turn) values (${pid}, ${day}::date, ${stamp()}::timestamptz, ${nextTurn(0, p.n)}) on conflict do nothing returning extract(epoch from at)::float8 * 1000 as at, turn, trail`;
        run ??= await runOf(pid, day);
      }
      const { n, r } = turned(p, run?.turn || 0);
      return { ok: true, n, r, t: p.t, trail: (run?.trail || []).map(([t, k, c]) => (k === 'p' ? [t, k, c] : [t, k])) };
    },
    /** Guesses and hints, as they happen. from: how many came before these. */
    async move({ pid, day, from, moves }) {
      needToday(day);
      if (
        !isDealt(day) ||
        !Number.isInteger(from) ||
        from < 0 ||
        !Array.isArray(moves) ||
        moves.length > MOVES_AT_ONCE ||
        !moves.every(isMove)
      )
        throw badRun();
      const run = await follow(pid, day, from, moves, { may: limit(null, 'moves:' + pid, DAY_MS, MOVES) });
      return { ok: true, have: run.have };
    },
    /** A solved daily. log: all its moves. ago: how long it waited for a connection. */
    async finish({ pid, day, ms, log, ago, account }) {
      needToday(day);
      const dealt = isDealt(day);
      const [run, shut, had] = await Promise.all([
        runOf(pid, day),
        isShut(account, day),
        dealt ? sql`select 1 from scores where pid = ${pid} and day = ${day}::date` : [],
        dealt && puzzleOf(day),
        limit(null, 'finish:' + pid, DAY_MS, FINISHES),
      ]);
      if (!run) throw new Refuse('not started');
      if (shut) throw new Refuse('already played');
      if (!had.length) {
        await (dealt ? write({ pid, day, ms, log, run }) : old.write({ pid, day, ms, log, ago, run }));
        await addUpPoints(sql, pid);
      }
      return timed(day, pid);
    },
  };
}
