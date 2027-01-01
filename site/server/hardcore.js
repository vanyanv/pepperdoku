// Hardcore: one run of ever harder boards on one life. The first wrong guess ends it.
// The server deals every board, keeps its clock and checks each guess, so a run on the list was really played. No two runs have the same boards.
// A run belongs to the week it began in, and rests between two boards for as long as that week goes on. While a board is open its clock runs, whatever the player does.
import { randomBytes } from 'node:crypto';
import { DAY, Refuse } from './shared.js';
import { step } from '../../game/rules/hardcore-ladder.js';
import { colOf, generate } from '../../game/rules/board-logic.js';

export const HARD = { load: 700, late: 4000, pepper: 300, runs: 150, asks: 6000 }; // load: milliseconds before the clock starts, for the way to the phone. late: how much later than it says a guess may arrive. pepper: nobody finds one faster than this. runs, asks: a day

/** monday: the first day of the week that is on, as text. oddity: says why a board doesn't look like a person played it, or null. */
export function hardcore({ sql, now, limit, monday, oddity }) {
  const stamp = (t = now()) => new Date(t).toISOString(),
    ends = () => Date.parse(monday()) + 7 * DAY;
  const need = a => {
    if (!a) throw new Refuse('signed out', 401);
    if (!a.name) throw new Refuse('Pick a nickname first, so the list knows who you are.');
    return a.pid;
  };
  const deal = k => {
    const { n, tier } = step(k);
    let p;
    for (let i = 0; i < 20 && p?.t !== tier; i++)
      p = generate({ n, tier, seed: randomBytes(16).toString('hex'), tries: 300 });
    return { n, r: p.r, s: String(p.s) };
  };
  /** The run a player is in. One from an earlier week is over. */
  async function open(pid) {
    const [r] =
      await sql`select id, pid, monday::text as monday, boards, ms, board, extract(epoch from start)::float8 * 1000 as start, trail, odd from hardcore where pid = ${pid} and state = 'on'`;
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
    doing: {
      /** How it stands: the run that is on, and the best ones. */
      async hard({ account }) {
        return stands(need(account));
      },
      /** The next board and the start of its clock. Without a run a new one begins; anew: also when there is one, which is over then, unless it has only just begun. Asked twice, the same board comes back. */
      async hardgo({ account, anew }) {
        const pid = need(account);
        let [r, top] = await Promise.all([open(pid), best(pid), limit(null, 'hardask:' + pid, DAY, HARD.asks)]);
        if (r && anew === true && (r.boards || r.trail.length || (r.start != null && now() - r.start > 5000))) {
          await finish(r);
          r = null;
        }
        if (!r) {
          await limit(null, 'hard:' + pid, DAY, HARD.runs, {
            why: 'That’s a lot of runs for one day. Pepper needs a nap.',
          });
          [r] =
            await sql`insert into hardcore (id, pid, monday, at, board, start) values (${randomBytes(12).toString('hex')}, ${pid}, ${monday()}::date, ${stamp()}::timestamptz, ${JSON.stringify(deal(0))}::jsonb, ${stamp(now() + HARD.load)}::timestamptz) on conflict do nothing returning id, pid, monday::text as monday, boards, ms, board, extract(epoch from start)::float8 * 1000 as start, trail, odd`;
          r ??= await open(pid);
          if (!r) throw new Refuse('busy', 503); // two taps at once: one of them began it
        }
        if (r.start == null) {
          [r] =
            await sql`update hardcore set start = ${stamp(now() + HARD.load)}::timestamptz where id = ${r.id} and boards = ${r.boards} and start is null and state = 'on' returning id, pid, monday::text as monday, boards, ms, board, extract(epoch from start)::float8 * 1000 as start, trail, odd`;
          r ??= await open(pid);
          if (!r) throw new Refuse('busy', 503);
        }
        return view(r, top);
      },
      /** Guesses on the board that is open, each [milliseconds since its start, square]. at: the board's number. from: how many the game thinks have arrived. The answer has the run as it stands then, or none when it is over. */
      async hardguess({ account, run, at, from, moves }) {
        const pid = need(account),
          [r, top] = await Promise.all([open(pid), best(pid), limit(null, 'hardask:' + pid, DAY, HARD.asks)]);
        if (!r || r.id !== run || r.boards !== at || r.start == null) return view(r, top); // that board is done, or the week is
        const { n, s } = r.board,
          had = r.trail,
          t = now();
        if (!Number.isInteger(from) || from < 0 || from > had.length || !Array.isArray(moves) || moves.length > 2 * n)
          throw new Refuse('bad run');
        const add = [];
        let last = had.at(-1),
          slip = false;
        for (const [k, m] of moves.entries()) {
          const late = k < had.length - from;
          if (late && had.some(h => h[1] === m?.[1])) continue; // known already. Anything else among those comes from a second device, and counts like any guess
          if (
            !Array.isArray(m) ||
            !Number.isInteger(m[0]) ||
            !Number.isInteger(m[1]) ||
            m[1] < 0 ||
            m[1] >= n * n ||
            slip
          )
            throw new Refuse('bad run');
          const ms = late && last ? Math.max(m[0], last[0]) : m[0],
            i = m[1],
            hit = colOf(s, (i / n) | 0) === i % n;
          if (ms < (last ? last[0] : 0) || ms > t - r.start + 500 || (hit && [...had, ...add].some(h => h[1] === i)))
            throw new Refuse('bad run');
          add.push((last = [ms, i, hit, Math.max(ms, t - r.start - HARD.late)]));
          slip = !hit;
        }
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
            await sql`update hardcore set trail = ${j}::jsonb where id = ${r.id} and boards = ${at} and state = 'on' and jsonb_array_length(trail) = ${len} returning id, pid, monday::text as monday, boards, ms, board, extract(epoch from start)::float8 * 1000 as start, trail, odd`;
          return now ? view(now, top) : stands(pid);
        }
        const ms = Math.round(Math.max(last[3], n * HARD.pepper)),
          odd = r.odd || oddity({ sol: s, ms, log: trail.map(m => [m[0], 'p', m[1]]), total: ms, seen: trail.length }),
          next = JSON.stringify(deal(at + 1)); // dealt now, so nobody waits for it later
        await sql`update hardcore set boards = boards + 1, ms = ms + ${ms}::int, odd = ${odd}, board = ${next}::jsonb, start = null, trail = '[]' where id = ${r.id} and boards = ${at} and state = 'on' and jsonb_array_length(trail) = ${len}`;
        return stands(pid);
      },
      /** Gives the run up. What it has cleared stays. */
      async hardstop({ account }) {
        const pid = need(account),
          [r, top] = await Promise.all([open(pid), best(pid)]);
        if (r) await finish(r);
        return view(null, top);
      },
    },
  };
}
