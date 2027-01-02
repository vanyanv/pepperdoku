// Fetches the rest of the game while the player looks at the posters, one thing after the other, so a tap never waits behind it.
import { $$ } from '../lib/dom.js';
import { whenIdle, within } from '../lib/waiting.js';
import { loadModule } from '../ui/screen-loader.js';
import { onShow } from '../ui/show-screen.js';
import { loadBoard } from './first-board.js';

/** In the order in which players need them. Names from screens/routes.js. */
const MODULES = ['menus', 'news', 'shop', 'album', 'wardrobe', 'profile', 'social', 'signin', 'hardcore', 'tour'];
const PICTURE_MS = 8000; // after that the next picture has its turn

/** Does `work` in a quiet moment, and resolves when it is done or went wrong. */
const inQuietMoment = work =>
  new Promise(done =>
    whenIdle(
      () =>
        work()
          .catch(() => {})
          .then(done),
      2500,
      400,
    ),
  );

let isPlaying = false;
const waiting = []; // what goes on once the board is closed
const notPlaying = () => (isPlaying ? new Promise(goOn => waiting.push(goOn)) : null);

/** While a board or an opening is on the screen nothing is fetched or read ahead. boot.js hears it too. */
export function pauseLoadingWhilePlaying() {
  onShow(screen => {
    const plays = screen === 'play' || screen === 'open';
    if (plays === isPlaying) return;
    isPlaying = plays;
    dispatchEvent(new CustomEvent('pd-busy', { detail: plays }));
    if (!plays) waiting.splice(0).forEach(goOn => goOn());
  });
}

async function readPicture(picture) {
  picture.loading = 'eager';
  if (!picture.complete || !picture.naturalWidth) {
    const loaded = new Promise(done => {
      picture.onload = picture.onerror = done;
    });
    await within(loaded, PICTURE_MS);
  }
  await picture.decode();
}

async function loadRest() {
  await loadBoard().catch(() => {});
  await loadModule('motion').catch(() => {});
  if (navigator.connection?.saveData) return;
  // the other posters' pictures are there before anybody swipes to them
  for (const picture of $$('#home img[loading]')) {
    await notPlaying();
    await inQuietMoment(() => readPicture(picture));
  }
  for (const name of MODULES) {
    await notPlaying();
    await inQuietMoment(() => loadModule(name));
  }
}

/** Begins once the page itself has everything. */
export function loadAhead() {
  const begin = () => whenIdle(loadRest, 2500, 400);
  if (document.readyState === 'complete') begin();
  else addEventListener('load', begin);
}
