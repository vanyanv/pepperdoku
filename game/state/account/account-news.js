// What the server tells about the account: when somebody signs in, and now and then afterwards.
import { E } from '../game.js';
import { native } from '../../platform/iphone.js';
import { mergeAccountSave } from './merge-saves.js';

/** A name for somebody whose boards wait on this device, made from their address so that the address itself isn't left on a shared phone. Never change it: saved games have it. */
export function waitingName(email) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (const letter of email) {
    const code = letter.codePointAt(0);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
    a ^= b >>> 15;
    b ^= a >>> 13;
  }
  return `p${a >>> 0}-${b >>> 0}-${email.length}`;
}

export function createAccountNews(account) {
  const { session, calls, ownAccount, hiddenPlayers, daily, levelPoints, saveSync, chestSeeds } = account;

  /** Somebody said yes. Never in the middle of a game, so then it waits. */
  function takeFriendCount(count) {
    const { acct } = E.S;
    if (acct.pals >= 0 && count > acct.pals) {
      if (E.G || E.R) return;
      E.emit('toast', { text: 'You have a new friend! See who under Friends.', ms: 4500 });
    }
    acct.pals = count;
  }
  /** What they did here after the account had signed them out. */
  function takeWaiting(email) {
    const left = E.unpark(waitingName(email));
    if (!left) return;
    mergeAccountSave(left);
    if (E.S.packs.log && !E.S.packs.keys && typeof left.keys === 'string') E.S.packs.keys = left.keys;
  }
  function take(answer) {
    const { acct } = E.S;
    ownAccount.setModerator(!!answer.boss);
    acct.suits = !!answer.suits;
    takeWaiting(answer.email);
    Object.assign(acct, {
      on: true,
      email: answer.email,
      points: answer.points,
      levels: answer.levels,
      rank: answer.rank,
      days: answer.days,
      best: answer.best || 0,
      asks: answer.asks || 0,
    });
    takeFriendCount(answer.pals || 0);
    if (answer.how) acct.how = answer.how;
    acct.perfect = answer.perfect || 0;
    E.S.me.name = answer.name || '';
    if (answer.save) mergeAccountSave(answer.save);
    if (answer.rev !== acct.rev) {
      acct.rev = answer.rev;
      acct.dirty = true;
    }
  }
  /** Somebody has come to this device: their account, and everything that waits goes out. */
  function moveIn(answer) {
    E.S.acct.rev = -1;
    E.S.me.key = '';
    take(answer);
    E.S.acct.dirty = true;
    E.saveNow();
    ownAccount.tellScreens();
    saveSync.sync();
    levelPoints.count();
    chestSeeds.askAnew();
  }

  return {
    moveIn,
    /** Asks for news, and hands in what waits. */
    async refresh() {
      if (!session.isOn()) return;
      const stamp = session.stamp(),
        isSamePlayer = () => session.isOn() && stamp === session.stamp();
      try {
        await daily.handIn();
        await levelPoints.count();
        if (!isSamePlayer()) return;
        const answer = await calls.account({ do: 'me', rev: E.S.acct.rev });
        if (!isSamePlayer()) return;
        take(answer);
        await saveSync.sync();
        E.saveNow();
        ownAccount.tellScreens();
        account.friends.tidy();
      } catch {} // the next time
    },
    /** A browser that lost its saved game may still be signed in: only the server knows. Answers true when a player came back, with everything they had. */
    async recall() {
      if (!session.isThere || native.app || session.isOn() || navigator.onLine === false) return false;
      const stamp = session.stamp(),
        answer = await calls.account({ do: 'me', rev: -1 }).catch(() => null);
      if (!answer?.email || stamp !== session.stamp() || session.isYoung()) return false;
      session.change();
      hiddenPlayers.forgetIds();
      Object.assign(E.S, { age: { ok: true, under: 0 }, seen: E.VERSION, dealt: {}, shut: {} });
      moveIn(answer);
      return true;
    },
  };
}
