// Asking for a sign-in code. Most of this is about who may have how many: only so many mails go out for free in a day, a script must not use
// them up, and nobody may find out here who has an account.
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../../../game/lib/dates.js';
import { Refuse } from '../lib/errors.js';
import { isApp } from '../lib/http.js';
import { mailboxOf, troubleKey } from '../lib/marks.js';
import { MAILS } from '../mail/mail-shares.js';
import { emailOf } from './email-address.js';

const NOT_SENT = 'The code could not be sent. Please try again in a minute.',
  FULL = { why: 'Pepper’s mailbag is full for today. Please try again tomorrow.' };

/** auth: see neon-auth.js. person(req): did this request come from a browser that somebody uses? daily, unsure: see MAILS. */
export function loginCode({ sql, salt, limit, auth, person, daily, unsure, reviewer, passes }) {
  /** The first three codes for a mailbox come before anybody's fourth. n: how many it had today. */
  const again = async n => {
    if (n > 3) await limit(null, 'codes:again', DAY_MS, MAILS.again, FULL);
  };
  /** The app can't take the bot check, and anybody can claim to be the app. So it has its own small share, and its own count for each mailbox: whatever happens there, the website keeps all of its mail. */
  async function countForApp(req, box) {
    await limit(req, 'code:app', DAY_MS, 6, { parts: 3 });
    await again(await limit(null, 'code:app:' + box, DAY_MS, 6));
    await limit(null, 'codes:app', DAY_MS, MAILS.app, FULL);
  }
  /** Callers that don't pass the bot check share a few codes a day, so a script can't use up everyone's or a mailbox's, and a player with an unusual browser still gets in. */
  async function countForWeb(req, box, isKnown) {
    if (!(await person(req))) {
      const why = 'We could not check your browser just now. Please try another one, or try again tomorrow.';
      await limit(null, 'code:unsure:' + box, DAY_MS, 3, { why });
      await limit(null, 'codes:unsure', DAY_MS, unsure, { why }); // one share for both, or it would tell who has an account
    } else {
      await limit(null, 'code:hour:' + box, HOUR_MS, 8);
      await again(await limit(null, 'code:day:' + box, DAY_MS, 12));
    }
    await limit(null, isKnown ? 'codes:known' : 'codes', DAY_MS, isKnown ? Math.ceil(daily * 0.6) : daily, FULL);
  }
  return async function code(req, body) {
    const email = emailOf(body.email),
      box = mailboxOf(email),
      sent = async () => ({ ok: true, ...(await passes.give(req, email)) });
    // An address runs out of its own tries before it can use up those of the mailbox, so nobody can lock another player out from one place.
    await limit(req, 'code', 10 * MINUTE_MS, 6);
    await limit(req, 'code:day', DAY_MS, 15);
    await limit(req, 'code:wide', DAY_MS, 40, { parts: 3 });
    if (reviewer.is(email)) return sent();
    await limit(req, 'code:' + box, DAY_MS, 5);
    const [known] = await sql`select 1 from accounts where email = ${email}`; // players who already have an account keep their own share of the day's mail
    if (isApp(req)) await countForApp(req, box);
    else await countForWeb(req, box, !!known);
    const r = await auth('/email-otp/send-verification-otp', { email, type: 'sign-in' });
    if (!r.ok) {
      console.error('account code', r.status, r.code);
      throw new Refuse('The code could not be sent. Please try again in a minute.', 502);
      throw new Refuse(NOT_SENT, 502);
    }
    const [bad] = await sql`delete from hits where k = ${troubleKey(email, salt)} returning k`;
    if (bad) throw new Refuse(NOT_SENT, 502); // left by mail/webhook.js
    return sent();
  };
}
