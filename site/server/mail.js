// The sign-in email. Neon Auth makes the code and hands it over here, signed; this sends it in Pepper's own design.
import { createPublicKey, verify } from 'node:crypto';
import { DAY, MAILS, MINUTE, Refuse, hash, limiter } from './shared.js';

const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const FACE = "Gabarito,'Trebuchet MS','Avenir Next',Verdana,sans-serif";

/** The email for one code. Tables and inline styles, because mail apps drop most else. The code is one piece of text, so it copies whole. */
export function letter({ code, minutes, site }) {
  const time = `${minutes} minute${minutes === 1 ? '' : 's'}`, host = site.replace(/^https:\/\//, '');
  const cell = (style, inside, cls = '') => `<tr><td align="center"${cls && ` class="${cls}"`} style="${style}">${inside}</td></tr>`;
  return {
    subject: `${code} is your PepperDoku code`,
    text: `Pepper brought your code:\n\n${code}\n\nType it on the sign-in screen. It works for ${time}.\n\nDidn't ask for this? You can ignore this email.\n\nPepperDoku\n${site}\n`,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>Your PepperDoku code</title>
<style>:root{color-scheme:light dark;supported-color-schemes:light dark}a{color:inherit}@media (prefers-color-scheme:dark){.out{background:#1b1019!important}.card{background:#2f1c29!important}.ink{color:#fff6e0!important}.soft{color:#d9c8c4!important}}[data-ogsc] .ink{color:#fff6e0!important}[data-ogsc] .soft{color:#d9c8c4!important}@media (max-width:420px){.code{font-size:44px!important;letter-spacing:5px!important}}</style></head>
<body class="out" style="margin:0;padding:0;background:#fff6e0">
<div style="display:none;max-height:0;overflow:hidden">It works for ${time}.</div>
<table role="presentation" class="out" width="100%" cellpadding="0" cellspacing="0" style="background:#fff6e0"><tr><td align="center" style="padding:20px 12px 32px">
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden">
${cell(`background:#35a3b5;font:400 40px/1.3 'Bagel Fat One',${FACE};color:#24121f`, `<img src="${site}/mail/pepper.gif" width="560" alt="PepperDoku" style="display:block;width:100%;max-width:560px;height:auto;border:0">`)}
${cell(`padding:28px 16px 0;font:700 25px/1.25 ${FACE};color:#24121f`, 'Pepper brought your code', 'ink')}
${cell('padding:20px 24px 0', `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#f9d44c" style="background:#f9d44c;border-radius:14px;padding:7px"><div class="code" style="border:2px dashed #7a5a1c;border-radius:9px;padding:12px 16px 12px 24px;font:700 52px/1.15 ${FACE};letter-spacing:8px;color:#24121f;white-space:nowrap">${esc(code)}</div></td></tr></table>`)}
${cell(`padding:20px 24px 0;font:500 18px/1.5 ${FACE};color:#24121f`, `Type it on the sign-in screen.<br>It works for ${time}.`, 'ink')}
${cell(`padding:22px 32px 30px;font:400 15px/1.5 ${FACE};color:#6b5562`, 'Didn’t ask for this? You can ignore this email.', 'soft')}
</table>
<p class="soft" style="margin:18px 0 0;font:400 14px/1.5 ${FACE};color:#6b5562">Play at <a href="${site}" style="color:inherit">${host}</a></p>
</td></tr></table></body></html>`,
  };
}

/** Sends through Resend. The same `id` never sends twice, so a repeated hand-over is safe. */
export const resend = (key, from) => async (to, mail, id) => {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': id }, body: JSON.stringify({ from, to: [to], ...mail }), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`mail ${r.status} ${(await r.json().catch(() => null))?.name || ''}`);
};

/** Neon Auth's public keys, kept until an unknown one turns up, and asked for at most once every 10 seconds. */
export const neonKeys = base => {
  let keys = [], asked = 0, going = null;
  const load = () => going ??= (async () => { asked = Date.now(); try { const r = await fetch(base + '/.well-known/jwks.json', { signal: AbortSignal.timeout(3000) }); if (!r.ok) throw new Error('keys ' + r.status); keys = (await r.json()).keys || []; } catch (e) { asked = 0; throw e; } })().finally(() => { going = null; }); // two codes at once wait for the same answer
  return async kid => {
    if (!keys.some(k => k.kid === kid) && (going || Date.now() - asked > 10000)) await load();
    return keys.find(k => k.kid === kid);
  };
};

export const troubleKey = (email, salt) => hash(`${salt}:mail trouble:${email}`).slice(0, 32);

export function mailer({ sql, keys, send, site, salt = '', now = () => Date.now(), daily = MAILS.all }) {
  const limit = limiter({ sql, salt, now }), b64 = t => Buffer.from(t).toString('base64url'), done = (status = 200) => new Response(null, { status });
  /** Checks that Neon Auth signed exactly this body, a moment ago. */
  async function genuine(raw, h) {
    const sig = h.get('neon-better-auth-signature'), kid = h.get('neon-better-auth-signature-kid'), at = h.get('neon-better-auth-timestamp');
    const [head, middle, end, more] = (sig || '').split('.'); if (!head || middle !== '' || !end || more !== undefined || !kid || !(Math.abs(now() - at) < 5 * MINUTE)) return false;
    const jwk = await keys(kid); if (!jwk || jwk.kty !== 'OKP') return false;
    return verify(null, Buffer.from(`${head}.${b64(`${at}.${b64(raw)}`)}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(end, 'base64url'));
  }
  async function POST(req) {
    let email;
    try {
      const raw = await req.text(); if (raw.length > 20000 || !await genuine(raw, req.headers)) { console.error('mail refused'); return done(401); }
      const e = JSON.parse(raw), d = e.event_data || {}; if (e.event_type !== 'send.otp' || d.otp_type !== 'sign-in' || !/^\d{6}$/.test(d.otp_code) || !e.user?.email) return done(); // nothing else is ever sent
      email = String(e.user.email).toLowerCase();
      const first = (req.headers.get('neon-better-auth-delivery-attempt') || '1') === '1'; if (first) await limit(null, 'mails', DAY, daily);
      const minutes = Math.max(1, Math.round((Date.parse(d.expires_at) - now()) / MINUTE)) || 10;
      await send(email, letter({ code: d.otp_code, minutes, site }), String(e.event_id));
      await sql`delete from hits where k = ${troubleKey(email, salt)}`; return done();
    } catch (e) {
      console.error('mail', e.message);
      // Neon Auth reports success either way, so leave a note that lets the sign-in screen say the code did not go out.
      if (email) await sql`insert into hits (k, slot, c, at) values (${troubleKey(email, salt)}, 0, 1, ${new Date(now()).toISOString()}::timestamptz) on conflict (k) do update set at = excluded.at`.catch(() => {});
      return done(e instanceof Refuse ? 400 : 500);
    }
  }
  return { POST };
}
