// The game starts here: what happens at the start, in its order. Each step is a file in start/.
// Only what the home screen needs is imported. Everything else loads on first use, by its name in screens/routes.js, and is fetched while the player looks at the posters.
import { E } from './state/game.js';
import { people } from './state/account/account.js';
import { cards } from './state/collection/collection.js';
import { center } from './state/game-center.js';
import { planReminder } from './state/plan-reminder.js';
import { native } from './platform/iphone.js';
import './ui/printed-marks.js';
import { app } from './ui/app-element.js';
import { openScreen } from './ui/open-screen.js';
import { loadModule, useRoutes } from './ui/screen-loader.js';
import * as install from './parts/install-sheet.js';
import { first, settle, standing } from './screens/home/home.js';
import { ROUTES } from './screens/routes.js';
import { followApp, followLeaving, wakeSoundAtFirstTouch } from './start/away-and-back.js';
import { followBackButton } from './start/back-button.js';
import { holdPuzzlesUntilBoardIsThere } from './start/first-board.js';
import { openToTests, screenInAddress } from './start/developer.js';
import { checkSaving, showGameNotices } from './start/game-notices.js';
import { startGreeting } from './start/greeting.js';
import { loadAhead, pauseLoadingWhilePlaying } from './start/load-ahead.js';
import { askForPicturesAgain, hideBrokenPictures } from './start/picture-repair.js';
import { applySettings, followSettings } from './start/player-settings.js';
import { followLinks, readLink } from './start/sent-links.js';

/** 'duel': has a friend played their part of a 1v1? 'social': does somebody want to be friends? Offline it doesn't look, which is fine. */
const watch = name =>
  loadModule(name)
    .then(module => module.watch())
    .catch(() => {});

useRoutes(ROUTES);
E.link({ people, cards });

// What the game and the browser tell us from now on. Whoever listens first hears it first, so the order counts.
holdPuzzlesUntilBoardIsThere(); // before the board itself listens
showGameNotices();
followSettings();
followBackButton();
followLinks();
hideBrokenPictures();
addEventListener('online', () => {
  askForPicturesAgain();
  standing(true);
});
wakeSoundAtFirstTouch();
followLeaving();
followApp();

// The first screen.
applySettings();
first();
app.classList.add('ready');
requestAnimationFrame(() => native.ready());

// What comes over it: a screen for a developer, a link, the hello or a letter.
openToTests();
const wanted = screenInAddress();
readLink();
if (wanted) openScreen(wanted);
else startGreeting();

// What can wait. Each at its own moment, so that they don't meet.
pauseLoadingWhilePlaying();
loadAhead();
setTimeout(() => {
  settle();
  planReminder();
  checkSaving();
  install.keep();
}, 600);
setTimeout(() => center.start(() => cards.count ?? 0), 1200);
if (people.duels) setTimeout(watch, 1500, 'duel');
if (people.api) setTimeout(watch, 4000, 'social');
