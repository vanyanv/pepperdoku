// Who plays on this device: is there a server, is somebody signed in, are they too young for it.
import { E } from '../game.js';
import { META } from '../../config.js';
import { DAY_MS } from '../../lib/dates.js';

/** What the build wrote into the page under this name, or ''. Names are in META. */
export const metaContent = name => document.querySelector(`meta[name="${name}"]`)?.content || '';

/** After a year the question about the age may come again. */
const YOUNG_FOR = 365 * DAY_MS;

export function createSession() {
  const boardUrl = metaContent(META.server),
    isThere = !!boardUrl;
  let changes = 0;
  const isOn = () => isThere && E.S.acct.on;
  return {
    /** Is there a server at all? */
    isThere,
    boardUrl,
    accountUrl: boardUrl.replace(/board$/, 'account'),
    /** Is somebody signed in? */
    isOn,
    /** Has the account signed this device out by itself? Its game is still here then, and waits for the same player. */
    hasLapsed: () => isThere && !isOn() && !!E.S.acct.email,
    /** Somebody on this device said that they are under 13, and not long ago. */
    isYoung: () => !isOn() && !!E.S.age.under && Date.now() - E.S.age.under < YOUNG_FOR,
    /**
     * Changes whenever somebody signs in or out, also in another tab. Take it before a question and compare it after the answer,
     * so that an answer which was on its way for the one before is not taken for the next.
     */
    stamp: () => `${changes} ${isOn()} ${E.S.acct.email}`,
    /** Somebody has signed in or out. */
    change() {
      changes++;
    },
  };
}
