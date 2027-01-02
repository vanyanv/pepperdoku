// One screen takes the place of another: a flat sheet of the next color slams over the last. What is on a screen doesn't matter here, see open-screen.js.
import { $ } from '../lib/dom.js';
import { afterPaint } from './after-paint.js';
import { app, inkColor } from './app-element.js';
import { currentScreen, setCurrentScreen } from './current-screen.js';
import { calm, wideWindow } from './display-mode.js';
import { moves } from './motion-slot.js';
import { holdTaps } from './taps.js';
import { fitScreen } from './text-fit.js';

const SLIDE = 220, // ms. At 140 a screen can be 40 px short, and a tap on a button at the bottom hit what is above it
  FADE = 160, // ms, for less motion
  SLIDE_IN = 'cubic-bezier(.3,.7,.1,1)',
  SLIDE_OUT = 'cubic-bezier(.6,0,.9,.6)';
const FADE_IN = [{ opacity: 0 }, { opacity: 1 }],
  FADE_OUT = [{ opacity: 1 }, { opacity: 0 }];

/** The first moments of a movement look the same as standing still. They are skipped, so the first picture after a tap has already moved. */
export const skipStart = (animation, ms = 16) => {
  if (!calm.matches) animation.currentTime = ms;
  return animation;
};

const shownListeners = [],
  atOnceListeners = [];
/** listener(id, was) after every change of screen, once it has been drawn. atOnce: before that, in the same frame. */
export const onShow = (listener, atOnce) => {
  (atOnce ? atOnceListeners : shownListeners).push(listener);
};

/** On a computer the page around the game takes the color of the screen, so a poster fills the window. See .around in the style sheets. */
export function colorAround(ink) {
  document.body.style.setProperty('background-color', ink && wideWindow.matches ? inkColor(ink) : '');
}
/** A long page takes the whole window of a computer, see "On a computer" in long-page.css. */
export const fitWindow = screen => app.classList.toggle('broad', screen.classList.contains('long'));

/** Puts a screen away. What moves on it stops first: the browser doesn't look at a hidden screen's style any more. */
function putAway(screen) {
  // .kept is the album under one of its cards: aside() in screen-changes.js
  if (screen.hidden || (moves.on && screen.matches('.kept'))) return;
  // On home only the poster in front moves, and only that is styled anew. The others are taken out of the page, which stops them too, and the album has a thousand elements to style anew
  if (screen.id === 'home' || screen.id === 'play')
    (screen.querySelector('.poster.on') || screen).classList.add('away');
  afterPaint(() => {
    if (screen !== currentScreen) screen.hidden = true;
  });
}

const slideIn = (screen, back) =>
  skipStart(
    screen.animate(
      calm.matches ? FADE_IN : [{ transform: `translateY(${back ? -100 : 100}%)` }, { transform: 'none' }],
      { duration: calm.matches ? FADE : SLIDE, easing: calm.matches ? 'linear' : SLIDE_IN },
    ),
  );

/**
 * Brings a screen that is in the page to the front. To make one and open it, use openScreen().
 * back: it comes from above. isNew: its words are new, so its slab may have to grow
 */
export function showScreen(id, back, isNew) {
  const from = currentScreen,
    to = $('#' + id);
  if (from === to) return;
  fitWindow(to);
  holdTaps(calm.matches ? 0 : SLIDE);
  setCurrentScreen(to);
  to.hidden = false;
  (to.querySelector('.poster.away') || to).classList.remove('away');
  if (to.inert) to.inert = false;
  to.style.zIndex = 5;
  from.style.zIndex = 1;
  document.querySelectorAll('.scr').forEach(screen => {
    if (screen !== from && screen !== to) putAway(screen);
  });
  if (id !== 'home') fitScreen(to, isNew); // home keeps its layout, and home.js has fitted what is new on it
  const animation = moves.on ? moves.enter(to, from, back) : slideIn(to, back);
  animation.onfinish = animation.oncancel = () => {
    if (currentScreen !== from) putAway(from);
  };
  atOnceListeners.forEach(listener => listener(id, from.id));
  afterPaint(() => shownListeners.forEach(listener => listener(id, from.id)));
}

/** The color of the screen that was there leaves upwards, over whatever putUnder() puts underneath. */
export function wipeAway(color, putUnder) {
  const wipe = $('#wipe');
  wipe.style.background = color;
  wipe.style.visibility = 'visible';
  putUnder();
  skipStart(
    wipe.animate(calm.matches ? FADE_OUT : [{ transform: 'none' }, { transform: 'translateY(-101%)' }], {
      duration: calm.matches ? FADE : SLIDE,
      easing: calm.matches ? 'linear' : SLIDE_OUT,
    }),
    40,
  ).onfinish = () => {
    wipe.style.visibility = 'hidden';
  };
}
