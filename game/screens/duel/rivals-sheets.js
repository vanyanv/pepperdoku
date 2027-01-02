// The sheets behind "More" on the list of who can be raced: how 1v1 works, adding a friend, and "Not today".
import { GROWS } from '../../rules/modes.js';
import { people } from '../../state/account/account.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { openScreen } from '../../ui/open-screen.js';
import { loadForPlayer } from '../../ui/screen-loader.js';
import { toast } from '../../ui/toast.js';
import { canCompete } from '../../parts/mode-pieces.js';
import { duelState } from './duel-state.js';

export const hasNoFriends = () => people.me().pals < 1;
export const addFriend = async () => (await loadForPlayer('social'))?.inviteFriend();

/** "Not today", and the way back. redraw: shows it in the list. */
export async function setCalm(isCalm, redraw) {
  try {
    await people.race('calm', { on: isCalm });
    if (duelState.friendList) duelState.friendList.calm = isCalm;
    redraw();
    toast(isCalm ? 'Nobody can ask you today.' : 'Your friends can ask you again.', 3500);
  } catch (error) {
    toast(people.why(error), 4000);
  }
}

export const showRules = () =>
  openSheet(
    '<h2 class="ask2">How 1v1 works</h2>' +
      '<p>You both get the very same board at the same moment. Whoever finds every Pepper first wins the round, and two rounds win the race.</p>' +
      `<p>There are no hints and no lives. ${GROWS} You see how many the other one has found, never where.</p>` +
      '<p>A friend is asleep? Race one board alone. They have three days to race your run, and the faster one wins. A board like that opens only once.</p>' +
      '<p>Your friends can see when you’re in the game. “Not today” hides that, and nobody can ask you for 12 hours.</p>' +
      sheetRow('n', 'Got it', '', 'quiet'),
    { n: closeSheet },
  );

/** changeCalm: what "Not today" does. */
export function showMore(changeCalm) {
  const then = action => () => {
    closeSheet();
    action();
  };
  const forFriends = canCompete()
    ? (hasNoFriends() ? sheetRow('t', 'Leaderboard') : sheetRow('a', 'Add a friend')) +
      sheetRow('q', 'Not today', 'Nobody can ask you for 12 hours')
    : '';
  openSheet(
    `<h2 class="ask2">1v1</h2>${sheetRow('r', 'How it works')}${forFriends}${sheetRow('n', 'Never mind', '', 'quiet')}`,
    {
      r: showRules,
      t: then(() => openScreen('table')),
      a: then(addFriend),
      q: then(changeCalm),
      n: closeSheet,
    },
  );
}
