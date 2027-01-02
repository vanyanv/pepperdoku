// A player's page, and what is behind it. This file only says which view is in which file.
//   my-page.js        your own page, from my-page-sections.js and my-races.js
//   their-page.js     somebody else's, from their-page-sections.js.   friend-actions.js: remove, report, hide
//   own-player.js     your own numbers.   play-records.js: your records.   Everybody else's come through parts/open-player.js
//   page-pieces.js    what all of these pages are put together from
import { VIEW, home } from '../../ui/screens.js';
import { howYouFindHer } from './how-you-find-her.js';
import { monthInPaws } from './month-in-paws.js';
import { myPage } from './my-page.js';
import { playerPoster } from './player-poster.js';
import { recordsPage } from './records-page.js';
import { theirPage } from './their-page.js';
import { whoSeesWhat } from './who-sees-what.js';

/** Without a player it is your own page. */
VIEW.who = (player = null, back = () => home()) => (!player || player.me ? myPage(back) : theirPage(player, back));
VIEW.paws = monthInPaws;
VIEW.records = recordsPage;
VIEW.stats = howYouFindHer;
VIEW.sees = whoSeesWhat;
VIEW.poster = playerPoster;

// Only until the screens that still ask here take these from where they are now
export {
  isSignedIn as signedIn,
  openPlayer as who,
  playerFromServer as theirs,
  sayFriends as met,
  wornBy as wears,
} from '../../parts/open-player.js';
export { pressButton as press, sayError as fail } from '../../ui/press-button.js';
