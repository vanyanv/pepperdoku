// When the game asks the server who is awake. Asking also says "I'm awake", so it stops for a game that lies open unused.
import { AWAKE_MS } from '../../rules/duel-timing.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { currentScreen } from '../../ui/current-screen.js';
import { canCompete, isOpen, now } from '../../parts/mode-pieces.js';
import { duelState } from './duel-state.js';

/** Everywhere else: an invitation is there within ten seconds, because whoever looks at their cards is awake, too. */
const USUAL_WAIT = 10000;
/** Milliseconds between two looks on these screens. 0 is never: nothing may interrupt a pack that is being opened. */
const WAIT_ON = { rivals: 4000, versus: 4000, end: 4000, open: 0, haul: 0 };
const WAIT_WHILE_ASKED = 3000,
  WAIT_WHILE_FRIEND_RACES = 5000;

let touchedAt = now(),
  timer = 0,
  look = () => {};

addEventListener(
  'pointerdown',
  () => {
    touchedAt = now();
  },
  { capture: true, passive: true },
);
/** How long ago the last finger came down. */
export const sinceTouch = () => now() - touchedAt;

/** A level or an endless board can wait for a race, because it stops and is kept. A daily and a rush can't. */
const canBoardWait = () => E.G && !E.R && /^[je]$/.test(E.G.mode) && !E.G.won && !E.G.lost && E.S.lvl > 2;

/** How long until the next look on this screen, or 0 for never. */
export function waitHere() {
  if (isOpen('play')) return canBoardWait() ? USUAL_WAIT : 0;
  return WAIT_ON[currentScreen.id] ?? USUAL_WAIT;
}
/** Is this a screen with a pace of its own? */
export const hasOwnPace = id => !!WAIT_ON[id];

/** Somebody who has friends, or has asked somebody who may say yes at any moment. */
const hopesForFriends = () => people.me().pals > 0 || !!people.known()?.sent.length;

/** Whether to ask now. */
export const mayLook = () =>
  !duelState.race &&
  canCompete() &&
  !document.hidden &&
  waitHere() &&
  sinceTouch() < AWAKE_MS &&
  (isOpen('rivals') || hopesForFriends());

/** How long to wait after a look. */
export function nextWait() {
  if (duelState.invitation) return WAIT_WHILE_ASKED;
  if (duelState.friendList?.friends.some(friend => friend.racing)) return WAIT_WHILE_FRIEND_RACES;
  return waitHere() || USUAL_WAIT;
}

/** Says what a look is, once at the start: see lookout.js. */
export const setLook = fn => {
  look = fn;
};
/** The next look comes after so many milliseconds, and no other one before. */
export function lookIn(ms) {
  clearTimeout(timer);
  timer = setTimeout(() => look(), ms);
}
/** No more looks until lookIn is called again. */
export const stopLooking = () => clearTimeout(timer);
