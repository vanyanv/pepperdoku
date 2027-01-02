// Keeps the saved game and the account in step. The server numbers every save it takes (rev). A phone that doesn't build on the newest one gets that one
// back, brings the two together and sends the result.
import { E } from '../game.js';
import { oneAtATime } from './one-at-a-time.js';
import { forAccountSave, mergeAccountSave } from './merge-saves.js';

/** When the other phone is always quicker it gives up after so many rounds, and the next change begins again. */
const ROUNDS = 4;
/** After a change it waits for the next one this long, so a few together are one message. */
const SOON = 1200;
/** Saves of ours whose answer is still out. Any of them may have arrived. */
const UNANSWERED_MOST = 20;

/** Notes that this save went out, and with how much help, for mergeHelp() in merge-saves.js. */
function noteSent(acct, sent) {
  const tags = Object.keys(acct.sent);
  if (tags.length > UNANSWERED_MOST) delete acct.sent[tags[0]];
  acct.sent[sent.tag] = [sent.hints, sent.finds];
}

export function createSaveSync(account) {
  const { session, calls } = account;
  let timer = 0;
  /** Was a save sent whose answer never came? It is known after a start, too, when the game was closed meanwhile. */
  const hasUnanswered = () => Object.keys(E.S.acct.sent).length > 0;

  function takeAnswer(acct, sent, answer) {
    acct.rev = answer.rev;
    if (!answer.ok) {
      mergeAccountSave(answer.save);
      acct.dirty = true;
      return;
    }
    acct.had = sent.hints;
    acct.hadF = sent.finds;
    acct.sent = {};
    if (answer.save) mergeAccountSave(answer.save); // this device had lost something, and the account hadn't
    if (E.S.packs.log === sent.packs?.log) account.packs.takeCollection(answer, true);
    account.packs.askIfNeeded();
  }
  /** Sends the saved game until the account has it. */
  const sync = oneAtATime(
    async () => {
      if (hasUnanswered()) E.S.acct.dirty = true;
      for (let round = 0; round < ROUNDS && session.isOn() && E.S.acct.dirty; round++) {
        const { acct } = E.S,
          sent = { ...forAccountSave(E.S), tag: 't' + Math.random().toString(36).slice(2) };
        acct.dirty = false;
        noteSent(acct, sent);
        E.saveNow();
        let answer;
        try {
          answer = await calls.account({ do: 'sync', rev: acct.rev, save: sent });
        } catch (error) {
          acct.dirty = true;
          throw error;
        }
        takeAnswer(acct, sent, answer);
        E.saveNow();
      }
    },
    { quiet: true },
  );

  return {
    sync,
    /** While a saved game is on its way, the server may not know everything in it yet. */
    isOnItsWay: () => E.S.acct.dirty || !!sync.running || hasUnanswered(),
    /** Something was played, picked or opened: the account hears of it in a moment. */
    progressChanged(after = SOON) {
      account.chestSeeds.askIfNeeded();
      account.packs.askIfNeeded();
      if (!session.isOn()) return;
      E.S.acct.dirty = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        sync();
        account.levelPoints.count();
      }, after);
    },
    /** What was going to be sent in a moment isn't any more. */
    cancel: () => clearTimeout(timer),
  };
}
