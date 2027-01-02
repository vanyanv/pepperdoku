// Which list is open, and the answers the server has given so far. Every part of the leaderboard reads it from here.
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { onShow } from '../../ui/show-screen.js';

/** The lists, by what the server calls them: 'best' is the one of this week. */
export const SPANS = [
  ['best', 'This week'],
  ['day', 'Today'],
  ['hard', 'Hardcore'],
  ['all', 'All time'],
];

/** What is open now. */
export const choice = {
  span: 'best',
  /** true or false: the side a link asked for, for this visit only */
  friendsOnce: null,
  page: 0,
  pages: 1,
  /** how far the list was scrolled */
  scrolled: 0,
};
onShow(id => {
  if (id !== 'table') choice.friendsOnce = null;
});

/** Back to the first row of the first page. */
export function startAtTop() {
  choice.scrolled = 0;
  choice.page = 0;
}

/** Somebody with friends starts on their side, until they pick the other one. near: how 2.7 and older kept that pick. */
export function wantsFriends() {
  const account = E.S.acct;
  if (choice.friendsOnce != null) return choice.friendsOnce;
  return account.side ? account.side === 'friends' : account.near || account.pals > 0;
}
/** Whether the list shows only friends. */
export const isFriendsList = () => people.on() && wantsFriends();
/** Whether somebody without an account wants to see friends, and has to sign up first. */
export const isFriendsForGuest = () => !people.on() && !people.young() && wantsFriends();

/** The last answer for each list, so coming back to one shows something at once. */
export const answers = new Map();
/** What the open list is called in `answers`. */
export const answerKey = () =>
  `${choice.span}${choice.span === 'day' ? E.dayKey() : ''}|${isFriendsList()}|${E.S.acct.email}`;
/** The answer for the open list, if there is one. */
export const openAnswer = () => answers.get(answerKey());

/** Whether today's puzzle is done. */
export const hasPlayedToday = () => !!E.S.daily[E.dayKey()];

E.on('hid', () => {
  answers.clear();
  people.heard = null;
});
E.on('people', () => {
  for (const key of answers.keys()) if (!key.endsWith('|' + E.S.acct.email)) answers.delete(key);
});
