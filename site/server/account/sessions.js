// Who is signed in, on which devices.
import { DAY_MS } from '../../../game/lib/dates.js';
import { needAccount } from '../lib/guards.js';
import { isApp } from '../lib/http.js';
import { randomHex } from '../lib/secrets.js';
import { cookie, readSession, sessionKey } from './cookies.js';

const YEAR = 365 * DAY_MS;

export function sessions({ sql, now, stamp }) {
  async function look(req) {
    const t = readSession(req);
    if (!t) return null;
    const [a] =
      await sql`select a.uid, a.pid, a.email, a.rev, a.boss, p.name from sessions s join accounts a on a.uid = s.uid join players p on p.pid = a.pid where s.token = ${t} and s.at > ${stamp(now() - YEAR)}::timestamptz`;
    return a || null;
  }
  const known = new WeakMap();
  /** Who is signed in on this request, or null. Asked once for each request. */
  const session = req => {
    if (!known.has(req)) known.set(req, look(req));
    return known.get(req);
  };
  return {
    session,
    /** The same, or a refusal. */
    need: async req => needAccount(await session(req)),
    /** Signs this device in. Returns what the answer has to bring along: a cookie, or for the app the token itself. */
    async start(req, uid) {
      const token = randomHex(32);
      await sql`delete from sessions where at < ${stamp(now() - YEAR)}::timestamptz`;
      await sql`insert into sessions (token, uid, at) values (${sessionKey(token)}, ${uid}, ${stamp()}::timestamptz)`;
      return isApp(req) ? { token } : { cookie: cookie(token, YEAR / 1000) };
    },
    /** Signs out every other device. Returns how many there were. */
    endOthers: async (req, uid) =>
      (await sql`delete from sessions where uid = ${uid} and token <> ${readSession(req)} returning 1 as ok`).length,
    async end(req) {
      const t = readSession(req);
      if (t) await sql`delete from sessions where token = ${t}`;
    },
  };
}
