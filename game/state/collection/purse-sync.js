// The player's treats and packs between this device, the server and the account: who is right when they differ.
// The server is right about seeds, free packs and the log of an account. Of two days' treats the better one stays. What was picked last is worn.
import { MOST_FREE_PACKS } from '../../rules/packs/prices.js';
import { packSteps } from '../../rules/packs/pack-log.js';
import { joinJars, tidyJar } from '../../rules/packs/treats.js';
import { SEED } from '../../rules/dice.js';
import { treatsBeforeJar } from './saved-purse.js';

/** The first of the server's seeds tells whose they are. */
const firstSeed = keys => (typeof keys === 'string' ? keys.slice(0, 16) : '');

/* ---------- the server ---------- */

/**
 * Takes in what the server answered to { do: 'packs' }: { keys, free, was }. It knows best which seeds, free packs and old treats are the player's.
 * Answers false when it is no use, and 'anew' when the packs opened here were from somebody else's seeds, so they can't stay.
 */
export function takeSeeds(s, answer) {
  const list = answer?.keys;
  if (!Array.isArray(list) || !list.length || !list.every(key => typeof key === 'string' && SEED.test(key)))
    return false;
  const keys = list.join(' '),
    had = s.packs.keys,
    isAnew = !!had && !!s.packs.log && firstSeed(had) !== firstSeed(keys);
  if (isAnew) s.packs.log = ''; // a guest's packs, and an account with packs of its own
  s.packs.seed = '';
  s.packs.keys = had.startsWith(keys) ? had : keys; // seeds that packs were opened with never go away
  s.packs.free = Number.isInteger(answer.free) ? Math.max(0, Math.min(MOST_FREE_PACKS, answer.free)) : 0;
  if (Number.isFinite(answer.was) && answer.was >= 0) s.jar.was = Math.floor(answer.was);
  return isAnew ? 'anew' : true;
}

/**
 * Takes in the server's own word for an account, { log, more }: its log takes the place of the copy here.
 * isSure: it is the answer to what was just sent. Otherwise packs that were opened here before, and that the server hasn't heard of yet, stay until it has.
 * Answers { given: the places in the list of what was given since, lost: whether packs that only this device knew are gone }.
 */
export function takeServerLog(s, answer, isSure = false) {
  const log = answer?.log,
    was = s.packs.log;
  if (typeof log !== 'string') return { given: [], lost: false };
  if (!isSure && was.length > log.length && was.startsWith(log)) return { given: [], lost: false };
  const follows = log.startsWith(was),
    news = follows ? packSteps(log.slice(was.length)) : [];
  s.packs.log = log;
  if (Array.isArray(answer.more)) s.packs.more = answer.more.filter(id => typeof id === 'string').join(' ');
  return {
    given: news.filter(step => step[0] === '=').map(step => parseInt(step.slice(1), 36)),
    lost: !follows,
  };
}

/* ---------- the account ---------- */

/** The part that is kept with the account. of: which player's seeds the packs were opened with. */
export const forAccount = s =>
  s.jar?.on
    ? {
        jar: { was: s.jar.was, days: s.jar.days },
        packs: { log: s.packs.log, of: firstSeed(s.packs.keys) },
        picks: s.picks,
      }
    : {};

/** An account that was last saved before there were packs: its treats come along. */
function addOldTreats(s, account) {
  const before = treatsBeforeJar({
    stars: {},
    daily: {},
    late: {},
    rushed: 0,
    ...account,
    endless: { won: account.won || 0 },
  });
  s.jar.was = Math.max(s.jar.was, before);
}

/** Of two picks the later one stays. */
function mergePicks(mine, theirs) {
  for (const what of ['wear', 'card']) {
    const at = what + 'At';
    if (theirs?.[at] > mine[at] && typeof theirs[what] === 'string') {
      mine[what] = theirs[what];
      mine[at] = theirs[at];
    }
  }
}

/** Of two different logs only one can stay; the treats spent on the other come back by themselves. Answers whether packs opened here are gone. */
function mergeLogs(packs, theirs) {
  const log = typeof theirs?.log === 'string' ? theirs.log : '',
    of = firstSeed(theirs?.of),
    mine = packs.log,
    sameSeeds = of === firstSeed(packs.keys),
    isOtherPlayers = !!of && !!packs.keys && !sameSeeds; // the same steps with other seeds bring other cards
  if (!log || log === mine) return false;
  if (sameSeeds && packSteps(mine).length > packSteps(log).length) return !mine.startsWith(log);
  packs.log = log;
  if (!sameSeeds) {
    packs.keys = '';
    packs.seed = '';
  }
  return !!mine && (isOtherPlayers || !log.startsWith(mine));
}

/** Brings in what the account has, as forAccount() wrote it. Answers true when packs opened here are gone. */
export function mergeAccount(s, account) {
  if (account && !account.jar && s.jar?.on) addOldTreats(s, account);
  if (!account?.jar || !s.jar) return false;
  const theirs = tidyJar(account.jar);
  if (s.jar.on) Object.assign(s.jar, joinJars(s.jar, theirs));
  else Object.assign(s.jar, theirs, { on: true });
  mergePicks(s.picks, account.picks);
  return mergeLogs(s.packs, account.packs);
}
