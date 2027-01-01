// Apple's reviewers can't read our mail, so one address gets in with a fixed code. Without both settings there is no such thing.
import { DAY_MS } from '../../../game/lib/dates.js';
import { isSame } from './code-pass.js';
import { emailOf } from './email-address.js';

/** The account App Review signs in to. It has no record at Neon Auth. */
export const REVIEWER = 'app-review';

function readSettings(review) {
  const code = String(review?.code ?? '').trim();
  try {
    return /^\d{6}$/.test(code) && { email: emailOf(review.email), code };
  } catch {
    return false;
  }
}
/** review: { email, code } from the settings of the server. */
export function appReviewer({ now, limit, review }) {
  const guest = readSettings(review);
  return {
    is: email => !!guest && email === guest.email,
    /** Answers like neon-auth.js does. */
    async signIn(req, otp) {
      // the code never changes, so guesses are counted by the day. The right one is given back
      const at = now(),
        count = async by => {
          await limit(req, 'review', DAY_MS, 10, { by, at, parts: 3 });
          await limit(null, 'review', DAY_MS, 50, { by, at });
        };
      await count(1);
      if (!isSame(otp, guest.code)) return { ok: false, status: 400, code: '' };
      await count(-1);
      return { ok: true, status: 200, data: { user: { id: REVIEWER } } };
    },
  };
}
