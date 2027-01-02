// Where leaving 1v1 leads: to the page it was opened from.
import { people } from '../../state/account/account.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { onShow } from '../../ui/show-screen.js';

const FRIENDS_POSTER = 5; // its place among the posters of the home screen
let openedFrom = '';

onShow((id, previous) => {
  if (id === 'rivals' && !['rivals', 'versus', 'play', 'end'].includes(previous)) openedFrom = previous;
});

/** Out of a race. */
export const leaveDuel = () => (openedFrom === 'home' ? goHome() : goHome(FRIENDS_POSTER));

/** Back from the list of who can be raced. */
export function leaveRivals() {
  if (openedFrom === 'home') return goHome();
  return people.on() ? openScreen('table') : goHome(FRIENDS_POSTER);
}
