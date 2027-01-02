// Every question to the server goes through here. It is asked once: whoever asks decides whether to try again.
import { E } from '../game.js';
import { HEADERS } from '../../config.js';
import { randomHex } from '../../lib/random.js';
import { native } from '../../platform/iphone.js';
import { answerError, connectionError, refusal } from './server-errors.js';

/** After so many milliseconds there won't be an answer any more. The tests know this number. */
const ANSWER_WITHIN = 14000;

/** What goes along with a question. The app has no cookies: it says who it is with the key from its keychain. */
function requestOptions({ body, extraHeaders, key, token, signal }) {
  const appHeaders = native.app && {
    [HEADERS.appVersion]: E.VERSION,
    ...(token && { authorization: 'Bearer ' + token }),
  };
  const common = { signal, ...(native.app && { credentials: 'omit' }) };
  if (!body) return { headers: { ...appHeaders, ...(key && { [HEADERS.guestKey]: key }) }, ...common };
  return {
    method: 'POST',
    headers: appHeaders ? { ...appHeaders, ...extraHeaders } : extraHeaders,
    body: JSON.stringify(body),
    ...common,
  };
}

export function createServerCalls(account) {
  const { session } = account;

  /** What a guest is known by to the server. It is made when it is needed for the first time. */
  const guestKey = () => (E.S.me.key ||= randomHex(16));

  let askedToUpdate = false;
  function askToUpdate() {
    if (askedToUpdate) return; // once a visit is enough
    askedToUpdate = true;
    E.emit('toast', {
      text: 'There’s a newer PepperDoku in the App Store. Until you update, you can play on and your progress stays right here.',
      ms: 8000,
    });
  }

  /** Answers what the server said, or fails with an error of server-errors.js. Without a body it only reads. */
  async function request(url, body, extraHeaders) {
    if (!session.isThere) throw refusal('There is no leaderboard here.');
    const stop = new AbortController(),
      timer = setTimeout(() => stop.abort(), ANSWER_WITHIN),
      key = !session.isYoung() && E.S.me.key, // a young player only looks at the leaderboard
      stamp = session.stamp();
    try {
      const token = native.app && session.isOn() ? await native.session() : null; // a keychain that doesn't answer is like no connection
      const response = await fetch(url, requestOptions({ body, extraHeaders, key, token, signal: stop.signal })),
        { status } = response;
      const answer = await response.json().catch(() => null);
      if (status === 426) askToUpdate();
      if (!answer || typeof answer !== 'object') throw connectionError(status); // a hotel's sign-in page, say
      if (response.ok) return answer;
      // only when it is about whoever is signed in now, and not about the one before
      if (
        status === 401 &&
        session.isOn() &&
        stamp === session.stamp() &&
        (!native.app || token === (await native.session()))
      )
        account.signIn.endedByServer();
      throw answerError(status, answer.error);
    } catch (error) {
      throw 'told' in error ? error : connectionError();
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    /** The leaderboard's function: everything a guest may do, too. body.do says what. */
    board: body => request(session.boardUrl, { ...body, key: guestKey() }),
    /** Reads from the leaderboard's function. question: what comes after the ? */
    read: question => request(`${session.boardUrl}?${question}`),
    /** The account's function. */
    account: (body, extraHeaders) => request(session.accountUrl, body, extraHeaders),
  };
}
