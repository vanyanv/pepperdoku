// Hardcore: one run of ever harder boards on one life. The first wrong guess ends it.
// The server deals every board, keeps its clock and checks each guess, so a run on the list was really played. No two runs have the same boards.
// A run belongs to the week it began in, and rests between two boards for as long as that week goes on. While a board is open its clock runs, whatever the player does.
import { DAY_MS } from '../../../game/lib/dates.js';
import { step } from '../../../game/rules/hardcore-ladder.js';
import { busy } from '../lib/errors.js';
import { needNickname } from '../lib/guards.js';
import { newBoard } from '../lib/new-board.js';
import { newId } from '../lib/secrets.js';
import { part } from '../lib/sql-parts.js';
import { HARD, readGuesses } from './hardcore-guesses.js';

/** What is read of a run. */
const RUN_COLUMNS = part`id, pid, monday::text as monday, boards, ms, board, extract(epoch from start)::float8 * 1000 as start, trail, odd`;
const racer = account => needNickname(account, 'Pick a nickname first, so the list knows who you are.').pid;
/** The board that comes after so many. */
const deal = done => {
  const { n, tier } = step(done),
    board = newBoard({ n, tier, goes: 20, tries: 300 });
  return { n, r: board.r, s: String(board.s) };
};

/** monday: the first day of the week that is on, as text. oddity: says why a board doesn't look like a person played it, or null. */
export function hardcore({ sql, now, stamp, limit, monday, oddity }) {
  const ends = () => Date.parse(monday()) + 7 * DAY_MS;
  /** The run a player is in. One from an earlier week is over. */
  async function open(pid) {
    const [r] = await sql`select ${RUN_COLUMNS} from hardcore where pid = ${pid} and state = 'on'`;
    if (!r) return null;
    if (r.monday !== monday()) {
      await finish(r);
      return null;
    }
    return r;
  }
  /** A run is over. Of each week only the best one of a player is kept, and beside it the best one that waits for a look, so that one never costs a player the other. */
  async function finish(r) {
    await sql`update hardcore set state = 'done', board = null, trail = '[]', start = null where id = ${r.id}`;
    await sql`delete from hardcore where pid = ${r.pid} and monday = ${r.monday}::date and state = 'done' and (odd is null) = ${r.odd == null}::boolean and id <> coalesce((select id from hardcore where pid = ${r.pid} and monday = ${r.monday}::date and state = 'done' and boards > 0 and (odd is null) = ${r.odd == null}::boolean order by boards desc, ms, at limit 1), '')`;
  }
  /** A player's best run of this week, and of all. */
  const best = async pid =>
    (
      await sql`select (select jsonb_build_object('boards', boards, 'ms', ms) from hardcore where pid = ${pid} and monday = ${monday()}::date and boards > 0 order by boards desc, ms limit 1) as week, (select jsonb_build_object('boards', boards, 'ms', ms) from hardcore where pid = ${pid} and boards > 0 order by boards desc, ms limit 1) as ever`
    )[0];
  /** What the player may see. The next board stays a secret until its clock runs: only its size is told. */
  const view = (r, { week, ever }, more) => ({
    ok: true,
    week,
    ever,
    ends: ends(),
    run: r
      ? {
          id: r.id,
          boards: r.boards,
          ms: r.ms,
          n: r.board.n,
          ...(r.start != null && {
            r: r.board.r,
            left: r.start - now(),
            have: r.trail.length,
            trail: r.trail.map(m => [m[0], m[1], m[2]]),
          }),
        }
      : null,
    ...more,
  });
  /** The run as it is now, for the player. */
  const stands = async (pid, more) => view(...(await Promise.all([open(pid), best(pid)])), more);
  return {
    /** How it stands: the run that is on, and the best ones. */
    async hard({ account }) {
      return stands(racer(account));
    },
    /** The next board and the start of its clock. Without a run a new one begins; anew: also when there is one, which is over then, unless it has only just begun. Asked twice, the same board comes back. */
    async hardgo({ account, anew }) {
      const pid = racer(account);
      let [r, top] = await Promise.all([open(pid), best(pid), limit(null, 'hardask:' + pid, DAY_MS, HARD.asks)]);
      if (r && anew === true && (r.boards || r.trail.length || (r.start != null && now() - r.start > 5000))) {
        await finish(r);
        r = null;
      }
      if (!r) {
        await limit(null, 'hard:' + pid, DAY_MS, HARD.runs, {
          why: 'That’s a lot of runs for one day. Pepper needs a nap.',
        });
        [r] =
          await sql`insert into hardcore (id, pid, monday, at, board, start) values (${newId()}, ${pid}, ${monday()}::date, ${stamp()}::timestamptz, ${JSON.stringify(deal(0))}::jsonb, ${stamp(now() + HARD.load)}::timestamptz) on conflict do nothing returning ${RUN_COLUMNS}`;
        r ??= await open(pid);
        if (!r) throw busy(); // two taps at once: one of them began it
      }
      if (r.start == null) {
        [r] =
          await sql`update hardcore set start = ${stamp(now() + HARD.load)}::timestamptz where id = ${r.id} and boards = ${r.boards} and start is null and state = 'on' returning ${RUN_COLUMNS}`;
        r ??= await open(pid);
        if (!r) throw busy();
      }
      return view(r, top);
    },
    /** Guesses on the board that is open, each [milliseconds since its start, square]. at: the board's number. from: how many the game thinks have arrived. The answer has the run as it stands then, or none when it is over. */
    async hardguess({ account, run, at, from, moves }) {
      const pid = racer(account),
        [r, top] = await Promise.all([open(pid), best(pid), limit(null, 'hardask:' + pid, DAY_MS, HARD.asks)]);
      if (!r || r.id !== run || r.boards !== at || r.start == null) return view(r, top); // that board is done, or the week is
      const { n, s } = r.board,
        had = r.trail,
        { add, slip } = readGuesses(r, from, moves, now());
      if (!add.length) return view(r, top);
      const trail = [...had, ...add],
        j = JSON.stringify(trail),
        len = had.length;
      if (slip) {
        if (
          (
            await sql`update hardcore set trail = ${j}::jsonb where id = ${r.id} and boards = ${at} and state = 'on' returning 1 as ok`
          ).length
        )
          await finish(r);
        return stands(pid, { over: { id: r.id, boards: r.boards, ms: r.ms } });
      }
      if (trail.length < n) {
        const [now] =
          await sql`update hardcore set trail = ${j}::jsonb where id = ${r.id} and boards = ${at} and state = 'on' and jsonb_array_length(trail) = ${len} returning ${RUN_COLUMNS}`;
        return now ? view(now, top) : stands(pid);
      }
      const ms = Math.round(Math.max(trail.at(-1)[3], n * HARD.pepper)),
        odd = r.odd || oddity({ sol: s, ms, log: trail.map(m => [m[0], 'p', m[1]]), total: ms, seen: trail.length }),
        next = JSON.stringify(deal(at + 1)); // dealt now, so nobody waits for it later
      await sql`update hardcore set boards = boards + 1, ms = ms + ${ms}::int, odd = ${odd}, board = ${next}::jsonb, start = null, trail = '[]' where id = ${r.id} and boards = ${at} and state = 'on' and jsonb_array_length(trail) = ${len}`;
      return stands(pid);
    },
    /** Gives the run up. What it has cleared stays. */
    async hardstop({ account }) {
      const pid = racer(account),
        [r, top] = await Promise.all([open(pid), best(pid)]);
      if (r) await finish(r);
      return view(null, top);
    },
  };
}
