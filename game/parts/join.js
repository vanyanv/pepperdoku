// Joining: who is signed in, the way through signing up or in and what comes after it, and when Pepper asks a player to do it.
// The steps themselves are screens, in screens/account. "No" is always possible, and the game goes on either way.
import { joinWords } from '../lib/text.js';
import { counted, formatNumber } from '../lib/numbers.js';
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { cards } from '../state/collection/collection.js';
import { currentScreen } from '../ui/current-screen.js';
import { openScreen, goHome } from '../ui/open-screen.js';

/** Signed in, and with a nickname: only then others can see this player. */
export const isSignedIn = () => people.on() && !!E.S.me.name;

/** What a player has to lose, in words: "Level 31, 12 cards and 8 days". */
export function whatYouHave() {
  const streak = E.streak();
  return joinWords(
    [
      `Level ${formatNumber(E.S.lvl + 1)}`,
      cards.found > 0 && counted(cards.found, 'card'),
      streak > 1 && `${formatNumber(streak)} days`,
    ].filter(Boolean),
  );
}

/* ---------- the way through ---------- */
let goal = null, // what runs once somebody is signed in. goal.quiet: the same without leaving the screen, for somebody who goes elsewhere first
  wayBack = null; // where the corner leads: to the screen that asked

/** What joining was for, or null. */
export const joinGoal = () => goal;
/** The way is at its end: nothing waits for it any more. */
export function endJoin() {
  goal = null;
  wayBack = null;
}
/** The player doesn't want to after all: back to where it began. */
export function leaveJoin() {
  const back = wayBack || (() => goHome());
  endJoin();
  back();
}
/**
 * Starts signing up or in at the right step, or goes straight on when there is nothing to do.
 * @param {() => void} [then] what it is for
 * @param {() => void} [back] where "no" leads, home without it
 */
export async function join(then, back) {
  if (isSignedIn()) {
    if (then) then();
    else openScreen('account');
    return;
  }
  goal = then || null;
  wayBack = back || null;
  if (people.on()) {
    openScreen('nick');
    return;
  }
  if (!people.api) {
    leaveJoin();
    return;
  }
  const from = currentScreen.id,
    step = await people.prepare();
  if (currentScreen.id === from) openScreen(step);
}

/* ---------- Pepper asks ---------- */
const ASKS_FROM_LEVEL = 3,
  ASKS_LEARNERS_FROM = 8; // somebody new learns the game first, see first-steps.js
/** Whether there is an account to be had here and now. */
export const canJoin = () => !!people.api && !people.on() && !people.young() && navigator.onLine !== false;
/** Whether Pepper has asked today, about levels or about a card. */
export const hasAskedToday = () => E.S.join.day === E.dayKey();
/** Whether leaving a finished level is the moment for the one ask about levels. Never on the same day as one about a card. */
export const isLevelAskDue = () =>
  canJoin() && !E.S.join.lvl && !hasAskedToday() && E.S.lvl >= (E.S.intro ? ASKS_LEARNERS_FROM : ASKS_FROM_LEVEL);
/** True when she asks. next: runs once the player is done with her, signed in or not. */
export function askAfterLevel(next) {
  if (!isLevelAskDue()) return false;
  E.S.join.lvl = true;
  E.save();
  openScreen('guard', 'level', next);
  return true;
}
