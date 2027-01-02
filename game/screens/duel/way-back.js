// Where leaving 1v1 leads: to the page it was opened from.
import { POSTER } from '../../data/numbered-places.js';
import { people } from '../../state/account/account.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { onShow } from '../../ui/show-screen.js';

let openedFrom = '';

onShow((id, previous) => {
  if (id === 'rivals' && !['rivals', 'versus', 'play', 'end'].includes(previous)) openedFrom = previous;
});

/** Out of a race. */
export const leaveDuel = () => (openedFrom === 'home' ? goHome() : goHome(POSTER.friends));

/** Back from the list of who can be raced. */
export function leaveRivals() {
  if (openedFrom === 'home') return goHome();
  return people.on() ? openScreen('table') : goHome(POSTER.friends);
}
