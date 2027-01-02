// Neon Auth makes the sign-in code and hands it over here, signed; this sends it.
import { createPublicKey, verify } from 'node:crypto';
import { DAY_MS, MINUTE_MS } from '../../../game/lib/dates.js';
import { createContext } from '../lib/context.js';
import { Refuse } from '../lib/errors.js';
import { dropMark, troubleKey } from '../lib/marks.js';
import { letter } from './letter.js';
import { MAILS } from './mail-shares.js';

/** keys: see neon-keys.js. send: see resend.js. site: the address of the website. daily: mails in all. */
export function mailWebhook({ sql: ask, keys, send, site, salt = '', now: clock, daily = MAILS.all }) {
  const { sql, now, stamp, limit } = createContext({ sql: ask, salt, now: clock }),
    b64 = t => Buffer.from(t).toString('base64url'),
    done = (status = 200) => new Response(null, { status });
  /** Checks that Neon Auth signed exactly this body, a moment ago. */
  async function genuine(raw, h) {
    const sig = h.get('neon-better-auth-signature'),
      kid = h.get('neon-better-auth-signature-kid'),
      at = h.get('neon-better-auth-timestamp');
    const [head, middle, end, more] = (sig || '').split('.');
    if (!head || middle !== '' || !end || more !== undefined || !kid || !(Math.abs(now() - at) < 5 * MINUTE_MS))
      return false;
    const jwk = await keys(kid);
    if (!jwk || jwk.kty !== 'OKP') return false;
    return verify(
      null,
      Buffer.from(`${head}.${b64(`${at}.${b64(raw)}`)}`),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(end, 'base64url'),
    );
  }
  async function POST(req) {
    let email;
    try {
      const raw = await req.text();
      if (raw.length > 20000 || !(await genuine(raw, req.headers))) {
        console.error('mail refused');
        return done(401);
      }
      const e = JSON.parse(raw),
        d = e.event_data || {};
      if (e.event_type !== 'send.otp' || d.otp_type !== 'sign-in' || !/^\d{6}$/.test(d.otp_code) || !e.user?.email)
        return done(); // nothing else is ever sent
      email = String(e.user.email).toLowerCase();
      const first = (req.headers.get('neon-better-auth-delivery-attempt') || '1') === '1';
      if (first) await limit(null, 'mails', DAY_MS, daily);
      const minutes = Math.max(1, Math.round((Date.parse(d.expires_at) - now()) / MINUTE_MS)) || 10;
      await send(email, letter({ code: d.otp_code, minutes, site }), String(e.event_id));
      await dropMark(sql, troubleKey(email, salt));
      return done();
    } catch (e) {
      console.error('mail', e.message);
      // Neon Auth reports success either way, so leave a note that lets the sign-in screen say the code did not go out.
      if (email)
        await sql`insert into hits (k, slot, c, at) values (${troubleKey(email, salt)}, 0, 1, ${stamp()}::timestamptz) on conflict (k) do update set at = excluded.at`.catch(
          () => {},
        );
      return done(e instanceof Refuse ? 400 : 500);
    }
  }
  return { POST };
}
