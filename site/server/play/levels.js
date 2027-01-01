// Finished levels. Each counts once, at its first solve, for an account only, and only if the server saw it being opened.
import { DAY_MS, utcDay } from '../../../game/lib/dates.js';
import { LEVELS_AT_ONCE } from '../../../game/rules/limits.js';
import { levelPoints } from '../../../game/rules/points.js';
import { Refuse, badRun, signedOut } from '../lib/errors.js';
import { mailboxOf } from '../lib/marks.js';
import { oneOfNumbers } from '../lib/sql-parts.js';
import { addUpPoints } from '../players/scores.js';
import { fits, judge, wayOf } from './judge.js';

/** Levels that count in a day. */
const A_DAY = 120;
/** Levels open one after another, so one that is further ahead of what is solved can't come first. */
const AHEAD = 300;
/** So many opened levels are remembered, of an account and of a guest. */
const OPEN = 400,
  OPEN_GUEST = 60;
/** Nobody solves a level faster than this, in milliseconds for each row. */
const FASTEST_ROW = 500;

const isSlips = r => !!r && ['misses', 'hints', 'finds'].every(k => Number.isInteger(r[k]) && r[k] >= 0 && r[k] < 1e4);

/**
 * levels: gives every level's answer. before: answers that levels had earlier, by level. watched: from this day on a level has to have been opened here.
 * tops: lists(). onSolved(pid): called when something new counts. single: see lib/one-at-a-time.js.
 */
export function levelActions({ sql, now, stamp, limit, single, levels, before, watched, guests, tops, onSolved }) {
  /** Replays one solve. 1.9.0 gave levels 50 to 200 new boards, and 2.9.0 the ones from 201 on. A solve of the old one still counts: it may have waited for a connection, or come from an older copy of the game. */
  function replay(answers, v) {
    const on = answer => ({ ...judge(answer, v.ms, v.log, Infinity, FASTEST_ROW), way: wayOf(answer, v.log) });
    try {
      return on(answers[v.i]);
    } catch (e) {
      if (!(e instanceof Refuse) || !before.has(v.i)) throw e;
      return on(before.get(v.i));
    }
  }
  /** The solves that are right, by level: what goes into the table. done: how many levels this player has. later: gets the ones that are too far ahead. */
  function readSolves(list, answers, done, later) {
    const good = new Map();
    for (const v of [...list].sort((a, b) => a?.i - b?.i))
      try {
        // one bad entry doesn't hold up the others
        if (!Number.isInteger(v?.i) || !answers[v.i] || good.has(v.i)) continue;
        if (v.i >= done + good.size + AHEAD) {
          later.push(v.i);
          continue;
        }
        const r = replay(answers, v),
          // prior: how it went the first time, when that was offline and brought nothing. The first go is the one that counts
          first = isSlips(v.prior) && levelPoints(v.i, v.prior) < levelPoints(v.i, r) ? v.prior : r,
          { misses, hints, finds } = first;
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
    return good;
  }
  /** Takes out of `good` what the server's clock doesn't allow: levels that weren't opened here, and more play than there was time for. opened: when each was opened. done: what else was played since yesterday. Returns the levels that were not opened. */
  function checkTimes(good, { at, opened, done, later }) {
    const missed = [],
      from = new Map(opened.map(p => [p.lvl, p.at]));
    for (const [i, v] of good) {
      const t = from.get(i),
        wall = t == null ? 0 : at - t;
      if (wall < FASTEST_ROW * v.n) {
        if (utcDay(at) >= watched) {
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
    return missed;
  }
  /** list: finished levels, [{ i, ms, log, prior }]. */
  async function count({ pid, account, list }) {
    if (!Array.isArray(list) || !list.length || list.length > LEVELS_AT_ONCE) throw badRun();
    const at = now(), // one moment for the whole request, also around midnight
      answers = await levels(),
      later = [],
      quota = by => limit(null, 'solves:' + mailboxOf(account.email), DAY_MS, Infinity, { by, at }),
      asked = oneOfNumbers([...new Set(list.map(v => v?.i).filter(i => Number.isInteger(i) && answers[i]))]);
    const [[{ c }], had, opened, done] = await Promise.all([
      // how many are done, which of these, and for the server's clock when these were opened and what else was played since yesterday
      sql`select count(*)::int as c from solves where pid = ${pid}`,
      sql`select lvl from solves where pid = ${pid} and lvl in ${asked}`,
      sql`select lvl, extract(epoch from at)::float8 * 1000 as at from plays where pid = ${pid} and lvl in ${asked}`,
      sql`select ms, extract(epoch from opened)::float8 * 1000 as from from solves where pid = ${pid} and opened is not null and at > ${stamp(at - DAY_MS)}::timestamptz`,
    ]);
    const good = readSolves(list, answers, c, later);
    for (const { lvl } of had) good.delete(lvl); // already counted: costs nothing
    const missed = checkTimes(good, { at, opened, done, later });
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
      addUpPoints(sql, pid),
      tops.ever(pid),
      added.length ? onSolved(pid) : null,
      added.length ? sql`delete from plays where pid = ${pid} and lvl in ${oneOfNumbers(added.map(a => a.lvl))}` : null,
    ]);
    return { ok: true, counted: added.length, later, missed, points: ever.points, levels: p.levels };
  }
  return {
    /** A level is on the screen: its clock starts now, and the first time counts. */
    async open({ pid, lvl, account }, req) {
      if (!Number.isInteger(lvl) || !(await levels())[lvl]) throw new Refuse('bad level');
      if (!account && !(await guests.isKnown(pid))) await guests.welcome(pid, req, account);
      await Promise.all([
        sql`insert into plays (pid, lvl, at) select ${pid}, ${lvl}::int, ${stamp()}::timestamptz where not exists (select 1 from solves where pid = ${pid} and lvl = ${lvl}::int) on conflict do nothing`,
        sql`delete from plays where pid = ${pid} and lvl in (select lvl from plays where pid = ${pid} order by at desc offset ${account ? OPEN : OPEN_GUEST}::int)`,
      ]);
      return { ok: true };
    },
    /** Solved levels. One request after another, or two at once could both use the same time. */
    async solve({ pid, account, list }) {
      if (!account) throw signedOut();
      return single('solve:' + pid, () => count({ pid, account, list }));
    },
  };
}
