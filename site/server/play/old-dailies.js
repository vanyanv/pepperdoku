// Dailies from before the server dealt them (SERVER_DEALS_FROM in game/rules/calendar.js). Only a run of today or a day beside it is taken, so since then nobody
// gets here any more. It can go as soon as the tests no longer play such days; the game still has to hear 'update' when it asks to start one, see daily.js.
import { DAY_MS } from '../../../game/lib/dates.js';
import { Refuse } from '../lib/errors.js';
import { numberOfDay } from '../lib/iso-time.js';
import { CLOSES, FASTEST_ROW, OPENS, countedAway, judge } from './judge.js';
import { answer } from './puzzles.js';

const GRACE = 10000;

/** days: gives the list of answers. runOf: see daily-runs.js. */
export function oldDailies({ sql, now, stamp, days, guests, runOf }) {
  return {
    async start({ pid, day, account }, req) {
      const t = now() / DAY_MS - numberOfDay(day);
      if (t < OPENS || t > CLOSES) throw new Refuse('not today');
      if (await runOf(pid, day)) return { ok: true };
      await guests.welcome(pid, req, account);
      await sql`insert into runs (pid, day, at) values (${pid}, ${day}::date, ${stamp()}::timestamptz) on conflict do nothing`; // the first start is the one that counts
      return { ok: true };
    },
    /** ago: how long the finished run waited for a connection. Older copies of the game don't say. */
    async write({ pid, day, ms, log, ago, run }) {
      const wall = now() - run.at,
        r = judge(answer(await days(), day), ms, log, wall, FASTEST_ROW, day);
      r.total += countedAway(Number.isFinite(ago) ? wall - ms - GRACE - Math.max(0, ago) : 0);
      const waited = Math.min(Math.max(0, wall - ms), Math.max(0, Number(ago) || 0)); // stamped when it was finished, not when it arrived
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at) values (${pid}, ${day}::date, ${ms}, ${r.misses}, ${r.hints}, ${r.finds}, ${r.total}, ${stamp(now() - waited)}::timestamptz) on conflict do nothing`;
    },
  };
}
