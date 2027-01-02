// Five-card packs. The server gives a guest the seeds for the next ones ahead of time, so they open offline, too. For an account it opens the packs itself.
import { E } from '../game.js';
import { randomHex } from '../../lib/random.js';
import { wait } from '../../lib/waiting.js';
import { PACKS_PER_SEED } from '../../rules/dice.js';
import { packSteps, packsInLog } from '../../rules/packs/pack-log.js';
import { takeSeeds, takeServerLog } from '../collection/purse-sync.js';
import { hasNextSeed } from '../collection/saved-purse.js';
import { TWO_PLACES } from './merge-saves.js';
import { oneAtATime } from './one-at-a-time.js';
import { SIGNED_OUT, refusal } from './server-errors.js';

/** Characters of a log that are sent, so that the message stays below what the server reads. */
const LOG_SENT = 60000;
/** Days of the treat jar that go along with a pack. */
const DAYS_SENT = 10;
/** A lost answer is asked for again after so many milliseconds. */
const AGAIN_AFTER = 300;

const REFUSED = {
  closed: 'That pack isn’t sold today.',
  wait: 'That’s a lot of packs. Pepper needs a nap, so try again a bit later.',
};
const TOO_FEW_TREATS = 'Pepper counted your treats again, and there aren’t enough. Nothing was spent.';

/** How many rows of pack seeds a log has used so far. */
const seedRowsUsed = log => Math.floor(packsInLog(log) / PACKS_PER_SEED);
/** Of these rows of seeds, only those that packs were opened from. */
export const seedRowsStarted = (keys, packsOpened) =>
  keys
    .split(' ')
    .slice(0, Math.ceil(packsOpened / PACKS_PER_SEED))
    .join(' ');

export function createPacksOnServer(account) {
  const { session, calls, saveSync } = account;
  const sayTwoPlaces = () => E.emit('toast', { text: TWO_PLACES, ms: 6000 });

  /** The server's word on what this account owns. isSure: see takeServerLog(). */
  function takeCollection(answer, isSure) {
    const news = takeServerLog(E.S, answer, isSure);
    if (news.lost) sayTwoPlaces();
    if (news.given.length) E.emit('given', news.given);
  }

  /* ---------- seeds, the free packs, and the treats brought along ---------- */
  let askedFor = ''; // the player and how many rows of seeds they had used
  const nowFor = (email, log) => email + '|' + seedRowsUsed(log);
  /** Asked again until the account's saved game is there. */
  const ask = oneAtATime(
    async () => {
      if (!session.isThere || !E.S.jar?.on) return;
      if (session.hasLapsed() && askedFor === nowFor(E.S.acct.email, E.S.packs.log)) return; // the answer would be the same
      // the first time, the server writes down the treats so far from the account's saved game, so that has to be up to date
      if (session.isOn() && E.S.acct.dirty && !E.S.packs.keys) {
        await saveSync.sync();
        if (E.S.acct.dirty) return;
      }
      const save = E.S,
        who = save.acct.email,
        { log } = save.packs,
        wasOnItsWay = saveSync.isOnItsWay(), // then the server's log takes nothing away: it may not have the packs in that saved game yet
        answer = await calls.board({ do: 'packs', log: log.slice(0, LOG_SENT) });
      if (E.S !== save || save.acct.email !== who) return;
      if (session.hasLapsed() && log && !save.packs.keys.startsWith(answer.keys?.[0])) {
        askedFor = nowFor(who, log); // a guest's seeds: with them the account's packs would be gone until its player signs in again
        return;
      }
      const content = () => JSON.stringify([save.packs, save.jar.was]),
        before = content(),
        taken = takeSeeds(save, answer);
      if (!taken) return;
      if (taken === 'anew') sayTwoPlaces();
      if (session.isOn()) takeCollection(answer, save.packs.log === log && !wasOnItsWay && !saveSync.isOnItsWay());
      if (answer.ready) askedFor = nowFor(who, log);
      if (content() === before) return; // only something new is worth saving, or asking and saving would go round and round
      E.saveNow();
      E.emit('people');
      if (session.isOn()) saveSync.progressChanged();
    },
    { quiet: true },
  );
  function askIfNeeded() {
    const save = E.S;
    if (!session.isThere || !save.jar?.on || !navigator.onLine) return;
    if (!hasNextSeed(save) || askedFor !== nowFor(save.acct.email, save.packs.log)) ask();
  }

  /* ---------- for an account ---------- */
  /** One question. A lost answer is asked for once more: with the same id the same tap never opens two packs. */
  async function askForStep(id, what, tries, checkPlayer) {
    const save = E.S,
      days = Object.fromEntries(Object.entries(save.jar.days).sort().slice(-DAYS_SENT)),
      { rev } = save.acct;
    try {
      const answer = await calls.account({
        do: 'open',
        id,
        at: packSteps(save.packs.log).length,
        step: what,
        rev,
        jar: { was: 0, days },
      });
      return { answer, rev };
    } catch (error) {
      if (error.no || tries.lost++) throw error;
      await wait(AGAIN_AFTER);
      if (!checkPlayer()) throw error;
      return askForStep(id, what, tries, checkPlayer);
    }
  }
  /** The server hasn't seen the latest treats yet. */
  async function sendTreats() {
    E.S.acct.dirty = true;
    if (saveSync.sync.running) await saveSync.sync.running;
    await saveSync.sync();
  }
  /**
   * Opens a pack, makes a card or takes something for stars, for an account. The server does it and writes it down before anybody sees it,
   * so it is safe the moment it is on the screen. Answers [[id, new?, treats back]], or null when another device was quicker and the
   * question has to be asked anew.
   */
  const takeStep = oneAtATime(async what => {
    const stamp = session.stamp(),
      isSamePlayer = () => stamp === session.stamp(),
      id = randomHex(8),
      tries = { lost: 0 };
    for (let hasSent = false; ;) {
      const { answer, rev } = await askForStep(id, what, tries, isSamePlayer);
      if (!isSamePlayer()) throw refusal(SIGNED_OUT);
      takeCollection(answer, true);
      if (answer.ok) {
        const { acct } = E.S;
        if (answer.near && acct.rev === rev) acct.rev = answer.rev;
        E.saveNow();
        askIfNeeded();
        return answer.got;
      }
      E.saveNow();
      if (answer.why === 'moved') return null;
      if (hasSent || (answer.why !== 'save' && answer.why !== 'short'))
        throw refusal(REFUSED[answer.why] || TOO_FEW_TREATS);
      hasSent = true;
      await sendTreats();
      if (!isSamePlayer()) throw refusal(SIGNED_OUT);
    }
  });

  return { takeCollection, ask, askIfNeeded, takeStep };
}
