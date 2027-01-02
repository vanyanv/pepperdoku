// Signing out, and deleting an account.
import { DAY_MS } from '../../../game/lib/dates.js';
import { HIDDEN_PLAYERS_MOST } from '../../../game/rules/limits.js';
import { addLastingMarks, dropMark, lastingKey, playedKey, troubleKey } from '../lib/marks.js';
import { REVIEWER } from './app-reviewer.js';
import { cookie } from './cookies.js';

export function leaving({ sql, salt, now, stamp, sessions }) {
  const signedOff = () => ({ ok: true, cookie: cookie('', 0) });
  /** Today's puzzle still counts for this mailbox, so deleting an account is no second go. Returns the new marks. */
  async function markPlayedDays(a) {
    const marks = [];
    for (const {
      day,
    } of await sql`select day::text as day from runs where pid = ${a.pid} and day > ${stamp(now() - 3 * DAY_MS)}::timestamptz`)
      marks.push(
        ...(await sql`insert into hits (k, slot, c, at) values (${playedKey(salt, a.email, day)}, 0, 1, ${stamp()}::timestamptz) on conflict (k) do nothing returning k`),
      );
    return marks;
  }
  /** Somebody's no outlives the account that got it, and so does a nickname taken away. Only scrambled marks stay, for a year. */
  async function markRefusals(a) {
    const [{ barred }] = await sql`select barred from players where pid = ${a.pid}`,
      noes =
        await sql`select b from friends where a = ${a.pid} and state = 'no' order by at desc limit ${HIDDEN_PLAYERS_MOST}::int`,
      keep = [
        ...noes.map(f => lastingKey(salt, a.email, 'no', f.b)),
        ...(Array.isArray(barred) ? barred : []).slice(-50).map(l => lastingKey(salt, a.email, 'barred', l)),
      ];
    if (keep.length) await addLastingMarks(sql, now(), keep);
  }
  return {
    /** Signs out every other device. */
    async others(req) {
      const a = await sessions.need(req);
      return { ok: true, count: await sessions.endOthers(req, a.uid) };
    },
    async out(req) {
      await sessions.end(req);
      return signedOff();
    },
    /** The account, its saved game, times, nickname and email. */
    async delete(req) {
      const a = await sessions.need(req),
        marks = await markPlayedDays(a);
      // email first: if it fails, the player is still signed in and can try again
      if (a.uid !== REVIEWER)
        try {
          await sql`select forget_user(${a.uid}::uuid)`;
        } catch (e) {
          for (const { k } of marks) await dropMark(sql, k); // still here, so today still counts
          throw e;
        }
      await markRefusals(a);
      await dropMark(sql, troubleKey(a.email, salt));
      await sql`delete from players where pid = ${a.pid}`;
      return signedOff();
    },
  };
}
