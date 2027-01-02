// Signing in with a code from an email, the nickname, and all the ways out.
import { E } from '../game.js';
import { native } from '../../platform/iphone.js';
import { LOGIN_CODE_DIGITS } from '../../rules/limits.js';
import { packsInLog } from '../../rules/packs/pack-log.js';
import { waitingName } from './account-news.js';
import { forAccountSave } from './merge-saves.js';
import { shareSameCall } from './one-at-a-time.js';
import { seedRowsStarted } from './packs-on-server.js';
import { SIGNED_OUT, connectionError, refusal } from './server-errors.js';

/** The same address gets no second email before so many milliseconds. */
const AGAIN_AFTER = 30000;
const NO_MAIL = { email: '', at: 0 };
const tooYoung = () => refusal('Let’s just play!', { young: true });

export function createSignIn(account) {
  const { session, calls, botCheck, ownAccount, hiddenPlayers, daily, levelPoints, saveSync } = account;
  let mailed = NO_MAIL, // who the last code went to, and when. pass: the server's word that goes back with the code
    tries = 0;
  const secondsToWait = () => Math.max(0, Math.ceil((mailed.at + AGAIN_AFTER - Date.now()) / 1000));
  const needAccount = more => {
    if (!session.isOn()) throw refusal(SIGNED_OUT, more);
  };
  /** The phone may answer the question about the age while we wait. Then nothing counts any more. */
  const failed = error => {
    throw session.isYoung() ? tooYoung() : error;
  };

  /* ---------- in ---------- */
  async function mailCode(email) {
    const ticket = botCheck.isThere ? await botCheck.ticket() : undefined;
    return calls.account({ do: 'code', email, over13: E.S.age.ok }, ticket || undefined);
  }
  /** Sends a code. The same address again within half a minute gets no second mail: sent is false, and the first code still works. wait: seconds until a new one can be asked for. */
  async function sendCode(email) {
    const to = String(email ?? '').trim();
    if (!to) throw refusal('Type your email first.');
    if (session.isYoung()) throw tooYoung();
    if (!E.S.age.ok) throw refusal('Pick a month and a year first.', { age: true });
    if (to === mailed.email && secondsToWait()) return { email: to, sent: false, wait: secondsToWait() };
    const mine = ++tries,
      { pass } = await mailCode(to).catch(failed);
    if (session.isYoung()) throw tooYoung();
    if (mine === tries) mailed = { email: to, at: Date.now(), pass }; // another address typed meanwhile is the one that counts
    return { email: to, sent: true, wait: secondsToWait() };
  }

  /** Makes room for whoever signs in. before: who was here last, '' for a guest. Answers whether that was somebody else. */
  function clearFor(email, before, packsOpened) {
    session.change();
    hiddenPlayers.forgetIds();
    const isOther = !!before && before !== email;
    if (isOther) {
      const keys = E.S.packs?.keys || '';
      E.reset(waitingName(before), { ...forAccountSave(E.S), hints: undefined, finds: undefined, keys });
    } else if (!before) {
      E.S.shut = {}; // a guest knows the others by other words
      // the server deals the packs that aren't started yet anew
      if (E.S.packs?.keys) E.S.packs.keys = seedRowsStarted(E.S.packs.keys, packsOpened);
    }
    return isOther;
  }
  /** Signs in with the code. isNew: there is no nickname yet, so that is the next step. other: somebody else's game was here, and waits for them. */
  async function enterCode(code) {
    const otp = String(code ?? '').replace(/\D/g, ''),
      { email, pass } = mailed;
    if (session.isYoung()) throw tooYoung();
    if (!email) throw refusal('Type your email first.', { email: true });
    if (otp.length !== LOGIN_CODE_DIGITS) throw refusal('Type the 6 digits from the email.');
    // When a session ran out by itself, that player's game is still here. It waits for them, and nothing of it goes to somebody else who signs in.
    const before = E.S.acct.email,
      belongsToOther = !!before && before !== email.toLowerCase(),
      packsOpened = packsInLog(E.S.packs?.log || ''),
      guest = { key: E.S.me.key || undefined, packs: packsOpened, cards: !!E.S.cards.log };
    const answer = await calls
      .account({
        do: 'enter',
        email,
        otp,
        over13: E.S.age.ok,
        ...(pass && { pass }),
        ...(!belongsToOther && guest),
      })
      .catch(failed);
    if (session.isYoung()) {
      calls.account({ do: 'out' }, answer.token && { authorization: 'Bearer ' + answer.token }).catch(() => {});
      throw tooYoung();
    }
    const isOther = clearFor(answer.email, before, packsOpened);
    if (native.app) native.keep(answer.token);
    mailed = NO_MAIL;
    E.S.dealt = {};
    daily.forgetMoves();
    levelPoints.forgetOpened();
    // Before the screens hear of the account. One without a saved game is new, too: the answer to the first code may have been lost
    E.S.lessons = E.S.intro && (!!answer.isNew || !answer.save || E.S.lessons);
    account.accountNews.moveIn(answer);
    return { isNew: answer.isNew || !answer.name, name: answer.name || '', ...(isOther && { other: true }) };
  }
  async function setName(name) {
    const wanted = String(name ?? '').trim(),
      stamp = session.stamp();
    if (!wanted) throw refusal('Type a nickname first.');
    needAccount();
    const answer = await calls.account({ do: 'name', name: wanted });
    if (stamp !== session.stamp()) throw refusal(SIGNED_OUT);
    E.S.me.name = answer.name;
    E.saveNow();
    ownAccount.tellScreens();
    return answer.name;
  }

  /* ---------- out ---------- */
  /** What every way out has in common. */
  function forgetAccount() {
    session.change();
    hiddenPlayers.forgetIds();
    ownAccount.setModerator(false);
  }
  /** The account has signed this device out. The game stays as it is, for the same player to come back to. */
  function endedByServer() {
    forgetAccount();
    E.S.acct.on = false;
    if (native.app) native.keep(null);
    E.saveNow();
    ownAccount.tellScreens();
    E.emit('toast', { text: SIGNED_OUT, ms: 4500 });
    E.emit('lapsed');
  }
  /** isGone: the account was deleted, so nothing waits for it. */
  function leave({ isGone }) {
    forgetAccount();
    saveSync.cancel();
    levelPoints.forgetOpened();
    mailed = NO_MAIL;
    const { email } = E.S.acct;
    E.S.acct.on = false;
    if (native.app) native.keep(null);
    E.reset(isGone ? '' : waitingName(email));
    ownAccount.tellScreens();
  }
  /** Signs out, once everything is safe on the account. Without a connection it can't be, so then the player stays signed in. */
  async function signOut() {
    if (!session.isOn()) return;
    const ended = { status: 401 };
    await daily.handIn();
    await levelPoints.count();
    needAccount(ended);
    if (saveSync.sync.running) await saveSync.sync.running;
    E.S.acct.dirty = true;
    await saveSync.sync();
    needAccount(ended);
    if (E.S.acct.dirty) throw connectionError();
    await calls.account({ do: 'out' });
    leave({ isGone: false });
  }
  /** Signs the account out on every other device, and tells how many that were. */
  async function signOutOthers() {
    needAccount();
    return (await calls.account({ do: 'others' })).count;
  }
  /** Deletes the account and everything on it, for good. */
  async function deleteAccount() {
    needAccount();
    saveSync.cancel();
    if (saveSync.sync.running) await saveSync.sync.running;
    await calls.account({ do: 'delete' });
    leave({ isGone: true });
  }

  return {
    secondsToWait,
    sendCode: shareSameCall(sendCode),
    enterCode: shareSameCall(enterCode),
    setName: shareSameCall(setName),
    signOut: shareSameCall(signOut),
    signOutOthers: shareSameCall(signOutOthers),
    deleteAccount: shareSameCall(deleteAccount),
    endedByServer,
  };
}
