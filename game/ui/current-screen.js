// Which screen is in front. It has a file of its own because nearly all of the kit asks, and only show-screen.js changes it.
import { $ } from '../lib/dom.js';

/** The <section> in front; its id is the screen's name. It changes: always read it through the import, never keep a copy from the start. */
export let currentScreen = $('#home');

/** Is this screen in front? */
export const isOpen = name => currentScreen.id === name;

/** Only for show-screen.js. */
export function setCurrentScreen(screen) {
  currentScreen = screen;
}
