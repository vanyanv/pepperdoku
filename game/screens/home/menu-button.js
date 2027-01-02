// The Menu button in the corner, and its dot for letters nobody has read yet.
import { early } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { fetchOnTouch } from './preload.js';

export const menuButton = ui.$('#more');
const NEWS_FROM = 12; // levels: before that a new player has enough that is new. The same in menu-sheet.js
let unread = 0;

/** Counts the letters. The news load with this, so it is called once the page is up. */
export async function showUnread() {
  const news = await ui.lazy('news').catch(() => null);
  unread = news ? news.unread().length : 0;
  menuButton.classList.toggle('dot', !!unread && !early(NEWS_FROM));
  menuButton.setAttribute('aria-label', unread ? 'Menu, one unread letter' : 'Menu');
}
fetchOnTouch(menuButton, 'menus');
menuButton.onclick = async () => {
  ui.feel('light', 1);
  (await ui.need('menus'))?.menu(unread);
};
E.on('news', showUnread);
