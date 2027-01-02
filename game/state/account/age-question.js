// Old enough for an account? Asked once, before the first sign-up or log-in on a device. The save remembers only the outcome, never the month and year,
// and none of it goes to the server but "13 or older". A no is kept with the day it was given, not with a birthday, which would give the birth month away.
import { E } from '../game.js';
import { within } from '../../lib/waiting.js';
import { native } from '../../platform/iphone.js';
import { oneAtATime } from './one-at-a-time.js';
import { refusal } from './server-errors.js';

const THIRTEEN = 13 * 12; // months
/** A phone that says nothing is quick about it. An answer after that comes as 'people'. */
const PHONE_WITHIN = 500;

const isMissing = value => value === '' || value == null;

export function createAgeQuestion({ session, ownAccount, botCheck }) {
  const isAnswered = () => E.S.age.ok || session.isYoung();
  function keepAnswer(isOldEnough) {
    E.S.age = { ok: isOldEnough, under: isOldEnough ? 0 : Date.now() };
    if (!isOldEnough) E.S.post = {};
    E.saveNow();
    ownAccount.tellScreens();
  }
  const firstStep = () => (session.isYoung() ? 'young' : E.S.age.ok ? 'email' : 'age');
  /** The same, and when the email comes next, the bot check is fetched ahead. */
  function goOn() {
    if (firstStep() === 'email') botCheck.load();
    return firstStep();
  }
  /**
   * On iPhone the system may know, and then there is no question.
   * atLaunch: only where the law wants apps to look at every start, so nobody else gets a sheet they didn't ask for.
   */
  const askPhone = oneAtATime(
    atLaunch =>
      native.age(atLaunch).then(answer => {
        const isClear = answer?.known === true && typeof answer.under === 'boolean';
        if (isClear && !session.isOn() && !session.isYoung()) keepAnswer(!answer.under);
      }),
    { quiet: true },
  );

  return {
    isAnswered,
    askPhone,
    /** Where signing in begins: 'age', 'email', or 'young' for nowhere. */
    firstStep,
    /** To wait for before the first step of signing in: the iPhone may answer the age question itself. */
    async prepare() {
      if (session.isThere && native.app && !session.isOn() && !isAnswered()) await within(askPhone(), PHONE_WITHIN);
      return goOn();
    },
    /** The answer to the question. month: 0 to 11, as in Date. The birthday itself isn't asked, so in the month of the 13th one the answer is still no. */
    answer(year, month) {
      const today = new Date(),
        y = +year,
        m = +month;
      if (isMissing(year) || isMissing(month) || !Number.isInteger(y) || !Number.isInteger(m) || m < 0 || m > 11)
        throw refusal('Pick a month and a year first.');
      const months = (today.getFullYear() - y) * 12 + today.getMonth() - m;
      if (months < 0) throw refusal('That month hasn’t come yet.');
      keepAnswer(months > THIRTEEN);
      return goOn();
    },
  };
}
