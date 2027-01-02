// Whoever asks for a code gets a pass along with it, and only the pass of the newest code lets anybody try one.
// So a stranger can't use up a player's code or their tries.
import { timingSafeEqual } from 'node:crypto';
import { MINUTE_MS } from '../../../game/lib/dates.js';
import { hash, shortHash } from '../lib/hash.js';
import { isApp } from '../lib/http.js';
import { PASS, cookie, readPass } from './cookies.js';

const PASS_FOR = 20 * MINUTE_MS;
/** Compares in a way that takes the same time however much of it is right. */
export const isSame = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));

export function codePasses({ sql, salt, now, stamp }) {
  const passKey = email => shortHash(`${salt}:pass:${email}`),
    signed = (email, at) => shortHash(`${salt}:pass:${email}:${at}`);
  async function pass(email) {
    const at = Math.floor(now()),
      got =
        await sql`insert into hits (k, slot, c, at) values (${passKey(email)}, ${at}, 1, ${stamp(at)}::timestamptz) on conflict (k) do update set slot = greatest(excluded.slot, hits.slot + 1), at = excluded.at returning slot::text as slot`;
    return `${got[0].slot}.${signed(email, got[0].slot)}`;
  }
  return {
    pass,
    /** A new pass, the way the answer brings it along: a cookie, or for the app the pass itself. */
    async give(req, email) {
      const p = await pass(email);
      return isApp(req) ? { pass: p } : { cookie: cookie(p, PASS_FOR / 1000, PASS) };
    },
    /** The number of the pass that came with this request, or '' when it is not the newest one. */
    async check(req, body, email) {
      const m = /^(\d{10,16})\.([0-9a-f]{32})$/.exec(readPass(req, body));
      if (!m || !isSame(m[2], signed(email, m[1])) || +m[1] < now() - PASS_FOR) return '';
      return (await sql`select 1 from hits where k = ${passKey(email)} and slot = ${m[1]}::bigint`).length ? m[1] : '';
    },
  };
}
