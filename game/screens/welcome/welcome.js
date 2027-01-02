// What greets a player: a new one with the hello, one who has played before with the letter of an update or a screen about something new.
// This file decides which, and gathers the screens, which are only needed then: main.js, the shared links and the news ask for it as `tour`.
import { STORAGE } from '../../config.js';
import { readJson, readText } from '../../lib/storage.js';
import { within } from '../../lib/waiting.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { items, newcomer, readAll, unread } from '../../state/news-read.js';
import { $ } from '../../lib/dom.js';
import { openScreen } from '../../ui/open-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import './gift.js';
import './hello.js';
import { LETTER, TEASER } from './letter.js';
import './new-duel.js';
import { isTouring } from './tour.js';

export { start } from './hello.js';
export { tour } from './tour.js';

const PACKS_WAIT = 1800;

/** A browser that saves nothing would be greeted every time, so there is no hello. */
const canSave = () => readJson(STORAGE.save)?.seen === E.VERSION;
/** Somebody with an account whose free packs this device hasn't heard of yet: the letter waits for them, but not for long. */
const heardOfPacks = () =>
  people.on() && !E.S.packs.keys && navigator.onLine !== false ? within(people.packs(), PACKS_WAIT) : null;
const isBusy = () => currentScreen.id !== 'home' || !$('#sheet').hidden || E.G || isTouring();

/** Opens what the home screen should start with, if anything. Main asks once, when the page is up and no friend's link is open. */
export async function greet() {
  if (newcomer()) {
    readAll();
    if (canSave()) openScreen('hello');
    return;
  }
  const news = unread();
  if (!news.some(version => version.letter)) {
    if (TEASER && news.includes(TEASER) && items(TEASER).length && !isTouring()) openScreen(TEASER.tease);
    return;
  }
  if (readText(STORAGE.letterLater) === LETTER.v) return;
  await heardOfPacks();
  if (!isBusy()) openScreen('update'); // otherwise they are doing something already: the letter waits under News, and for the next start
}
