// The sign-in email. Neon Auth makes the code and hands it over here, signed; this sends it in Pepper's own design.
import { createPublicKey, verify } from 'node:crypto';
import { DAY, MAILS, MINUTE, Refuse, hash, limiter } from './shared.js';

const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const INK = '#0f0d0e',
  FACE = "Anybody,'Arial Black','Helvetica Neue',Arial,sans-serif",
  TEXT = "Anybody,'Helvetica Neue',Arial,sans-serif";

/** The email for one code. Tables and inline styles, because mail apps drop most else. The code is one piece of text, so it copies whole. */
export function letter({ code, minutes, site }) {
  const time = `${minutes} minute${minutes === 1 ? '' : 's'}`,
    host = site.replace(/^https:\/\//, '');
  const row = (style, inside, cls = '') =>
    `<tr><td align="left"${cls && ` class="${cls}"`} style="${style}">${inside}</td></tr>`;
  return {
    subject: `${code} is your PepperDoku code`,
    text: `Pepper brought your code:\n\n${code}\n\nType it on the sign-in screen. It works for ${time}.\n\nDidn't ask for this? You can ignore this email. Nobody gets in without the digits.\n\nPepperDoku\n${site}\n`,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Your PepperDoku code</title>
<style>:root{color-scheme:light dark;supported-color-schemes:light dark}@media (prefers-color-scheme:dark){.out{background:#000000!important}.soft{color:#c9c4c5!important}}[data-ogsc] .soft{color:#c9c4c5!important}@media (max-width:360px){.code{font-size:44px!important;letter-spacing:2px!important}}</style><!--[if mso]><style>td,div,a{font-family:Arial,sans-serif!important}</style><![endif]--></head>
<body class="out" style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden">It works for ${time}.</div>
<table role="presentation" class="out" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:12px 12px 28px">
<!--[if mso]><table width="560" align="center"><tr><td><![endif]--><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${INK};border:5px solid ${INK}">
${row(`background:#4f7dff;font:900 40px/1.2 ${FACE};color:${INK}`, `<img src="${site}/mail/code.jpg" width="550" alt="You’ve got mail" style="display:block;width:100%;height:auto;border:0">`)}
${row(`background:#ffffff;border-top:5px solid ${INK};padding:16px 8px 14px;text-align:center`, `<div class="code" style="font:900 52px/1.1 ${FACE};letter-spacing:4px;color:${INK};white-space:nowrap">${esc(code)}</div>`)}
${row(`background:${INK};padding:18px 18px 4px;font:900 34px/1.05 ${FACE};color:#ffffff`, 'Six digits, by cat')}
${row(`background:${INK};padding:4px 18px 20px;font:600 17px/1.45 ${TEXT};color:#ffffff`, `Type them on the sign-in screen. They work for ${time}.`)}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">${row(`padding:16px 6px 0;font:500 15px/1.5 ${TEXT};color:#4c4648`, `Didn’t ask for this? You can ignore this email. Nobody gets in without the digits.<br><a href="${site}" style="color:inherit">${host}</a>`, 'soft')}</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`,
  };
}

/** Sends through Resend. The same `id` never sends twice, so a repeated hand-over is safe. */
export const resend = (key, from) => async (to, mail, id) => {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': id },
    body: JSON.stringify({ from, to: [to], ...mail }),
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw new Error(`mail ${r.status} ${(await r.json().catch(() => null))?.name || ''}`);
};

/** Neon Auth's public keys, kept until an unknown one turns up, and asked for at most once every 10 seconds. */
export const neonKeys = base => {
  let keys = [],
    asked = 0,
    going = null;
  const load = () =>
    (going ??= (async () => {
      asked = Date.now();
      try {
        const r = await fetch(base + '/.well-known/jwks.json', { signal: AbortSignal.timeout(3000) });
        if (!r.ok) throw new Error('keys ' + r.status);
        keys = (await r.json()).keys || [];
      } catch (e) {
        asked = 0;
        throw e;
      }
    })().finally(() => {
      going = null;
    })); // two codes at once wait for the same answer
  return async kid => {
    if (!keys.some(k => k.kid === kid) && (going || Date.now() - asked > 10000)) await load();
    return keys.find(k => k.kid === kid);
  };
};

export const troubleKey = (email, salt) => hash(`${salt}:mail trouble:${email}`).slice(0, 32);

export function mailer({ sql, keys, send, site, salt = '', now = () => Date.now(), daily = MAILS.all }) {
  const limit = limiter({ sql, salt, now }),
    b64 = t => Buffer.from(t).toString('base64url'),
    done = (status = 200) => new Response(null, { status });
  /** Checks that Neon Auth signed exactly this body, a moment ago. */
  async function genuine(raw, h) {
    const sig = h.get('neon-better-auth-signature'),
      kid = h.get('neon-better-auth-signature-kid'),
      at = h.get('neon-better-auth-timestamp');
    const [head, middle, end, more] = (sig || '').split('.');
    if (!head || middle !== '' || !end || more !== undefined || !kid || !(Math.abs(now() - at) < 5 * MINUTE))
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
      if (first) await limit(null, 'mails', DAY, daily);
      const minutes = Math.max(1, Math.round((Date.parse(d.expires_at) - now()) / MINUTE)) || 10;
      await send(email, letter({ code: d.otp_code, minutes, site }), String(e.event_id));
      await sql`delete from hits where k = ${troubleKey(email, salt)}`;
      return done();
    } catch (e) {
      console.error('mail', e.message);
      // Neon Auth reports success either way, so leave a note that lets the sign-in screen say the code did not go out.
      if (email)
        await sql`insert into hits (k, slot, c, at) values (${troubleKey(email, salt)}, 0, 1, ${new Date(now()).toISOString()}::timestamptz) on conflict (k) do update set at = excluded.at`.catch(
          () => {},
        );
      return done(e instanceof Refuse ? 400 : 500);
    }
  }
  return { POST };
}
