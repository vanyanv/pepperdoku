// Where leaving 1v1 leads: to the page it was opened from.
import { people } from '../../state/account/account.js';
import { go, home, onShow } from '../../ui/screens.js';

const FRIENDS_POSTER = 5; // its place among the posters of the home screen
let openedFrom = '';

onShow((id, previous) => {
  if (id === 'rivals' && !['rivals', 'versus', 'play', 'end'].includes(previous)) openedFrom = previous;
});

/** Out of a race. */
export const leaveDuel = () => (openedFrom === 'home' ? home() : home(FRIENDS_POSTER));

/** Back from the list of who can be raced. */
export function leaveRivals() {
  if (openedFrom === 'home') return home();
  return people.on() ? go('table') : home(FRIENDS_POSTER);
}
