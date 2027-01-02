// Typing the code: signs somebody in, and makes their account when it is the first time.
import { DAY_MS, MINUTE_MS } from '../../../game/lib/dates.js';
import { LOGIN_CODE_DIGITS } from '../../../game/rules/limits.js';
import { Refuse } from '../lib/errors.js';
import { hash } from '../lib/hash.js';
import { randomHex } from '../lib/secrets.js';
import { REVIEWER } from './app-reviewer.js';
import { emailOf } from './email-address.js';
import { mergeGuest } from './guest-merge.js';

/** A page from before the age question. It says so itself, since only it can't ask. */
const RELOAD = 'Signing up has changed a little. Please load the page again, then try once more.';
const RUN_OUT = 'That code has run out. Ask for a new one.';

/** auth: see neon-auth.js. profile: see own-profile.js. The others are the parts of this folder. */
export function signIn({ sql, salt, now, stamp, limit, auth, reviewer, passes, sessions, profile }) {
  /** Is it the right code? Returns who it is at the sign-in service. */
  async function checkCode(req, email, otp) {
    const r = reviewer.is(email) ? await reviewer.signIn(req, otp) : await auth('/sign-in/email-otp', { email, otp });
    if (r.ok && r.data?.user?.id) return String(r.data.user.id);
    if (r.status >= 500) {
      console.error('account enter', r.status, r.code);
      throw new Refuse('The sign-in is napping. Please try again in a minute.', 502);
    }
    throw new Refuse(/EXPIRED|TOO_MANY/.test(r.code) ? RUN_OUT : 'That’s not the code. Check the newest email.');
  }
  const find = async uid => (await sql`select uid, pid, email, rev, boss from accounts where uid = ${uid}`)[0];
  async function create(uid, email) {
    const fresh = hash('account:' + randomHex(24));
    await sql`insert into players (pid) values (${fresh})`;
    await sql`insert into accounts (uid, pid, email, at) values (${uid}, ${fresh}, ${email}, ${stamp()}::timestamptz) on conflict do nothing`;
    const a = await find(uid);
    if (a.pid !== fresh) await sql`delete from players where pid = ${fresh}`; // the same code on two devices at once
    return a;
  }
  return async function enter(req, body) {
    const email = emailOf(body.email),
      otp = String(body.otp ?? '').replace(/\D/g, '');
    if (otp.length !== LOGIN_CODE_DIGITS) throw new Refuse(`The code has ${LOGIN_CODE_DIGITS} digits.`);
    await limit(req, 'enter', 10 * MINUTE_MS, 20);
    await limit(req, 'enter:' + email, 10 * MINUTE_MS, 10);
    const slot = await passes.check(req, body, email);
    if (!slot) throw new Refuse(RUN_OUT);
    await limit(null, `enter:${email}:${slot}`, DAY_MS, 12); // counted for each pass, so somebody else's wrong tries never use up this player's
    const uid = await checkCode(req, email, otp);
    let a = await find(uid);
    const isNew = !a;
    if (isNew && body.over13 !== true) {
      // said only to whoever has the right code, so nobody learns from it who has an account. The address goes again
      if (uid !== REVIEWER) await sql`select forget_user(${uid}::uuid)`;
      throw new Refuse(RELOAD);
    }
    if (isNew) a = await create(uid, email);
    else if (a.email !== email) await sql`update accounts set email = ${email} where uid = ${uid}`;
    if (typeof body.key === 'string' && /^[0-9a-f]{32}$/.test(body.key))
      await mergeGuest({ sql, salt, now }, { body, email, pid: a.pid });
    const signedIn = await sessions.start(req, uid),
      [p] = await sql`select name from players where pid = ${a.pid}`;
    return { ...(await profile({ ...a, email, name: p.name })), isNew, ...signedIn };
  };
}
