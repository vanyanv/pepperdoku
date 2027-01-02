// Phones draw the keyboard over the page, and may push the page up to show the field. The screen being typed on follows the part that is still visible.
import { app } from '../../ui/app-element.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onShow } from '../../ui/show-screen.js';
import { fitScreen } from '../../ui/text-fit.js';

const SCREENS = new Set(['email', 'code', 'nick', 'seek']), // where there is a field to type in
  KEYBOARD_LEAST = 80, // less than this at the edge is no keyboard, but a bar of the browser
  TIGHT = 380; // with less room than this, what isn't needed for typing goes
const viewport = window.visualViewport;

let last = '0|0';
function follow() {
  const isTyping = SCREENS.has(currentScreen.id) && viewport && viewport.scale < 1.01,
    below = isTyping ? Math.max(0, Math.round(innerHeight - viewport.height - viewport.offsetTop)) : 0,
    above = isTyping && below + viewport.offsetTop > KEYBOARD_LEAST ? Math.max(0, Math.round(viewport.offsetTop)) : 0,
    isUp = below + above > KEYBOARD_LEAST,
    now = `${isUp ? below : 0}|${above}`;
  if (now === last) return;
  last = now;
  app.style.setProperty('--keys', isUp ? below + 'px' : '0px');
  app.style.setProperty('--pan', above + 'px');
  app.classList.toggle('typing', isUp);
  app.classList.toggle('tight', isUp && innerHeight - below - above < TIGHT);
  fitScreen(currentScreen);
}

let asked = 0;
// while the keyboard slides, these come several times a frame
const followOnce = () => {
  asked ||= requestAnimationFrame(() => {
    asked = 0;
    follow();
  });
};
viewport?.addEventListener('resize', followOnce);
viewport?.addEventListener('scroll', followOnce);
onShow(follow);
