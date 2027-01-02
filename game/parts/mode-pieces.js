// What 1v1 and Hardcore have in common: both are played against a clock of the server's, and only who is signed in is on a list.
// Everything here is small. It may not know the board, which comes after parts/ in the layers.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { currentScreen } from '../ui/current-screen.js';
import { openScreen } from '../ui/open-screen.js';
import { loadForPlayer } from '../ui/screen-loader.js';
import { postcard } from './share-picture.js';

/** Milliseconds on this page's own clock. Nobody can set it back, unlike the time of day. */
export const now = () => performance.now();

/** Is this the screen that is open? */
export const isOpen = id => currentScreen.id === id;

/** Signed in, old enough, and with a nickname: only then there are races with friends and a place on the list. */
export const canCompete = () => people.on() && !people.young() && !!E.S.me.name;

/** A button that leads through signing up and back to the screen it stands on, also when somebody changes their mind. */
export const signUpButton = screen => [
  'Sign up',
  () =>
    loadForPlayer('signin').then(module =>
      module?.join(
        () => openScreen(screen),
        () => openScreen(screen),
      ),
    ),
];

/**
 * The picture that Share sends. It is only described, and drawn, once somebody reaches for the button.
 * @param {() => { ink: string, big: string, title: string, by: string }} describe see parts/share-picture.js
 * @returns {() => object} always the same picture
 */
export function pictureOnDemand(describe) {
  let picture = null;
  return () => (picture ??= postcard(describe()));
}
