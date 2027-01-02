// Screens by name: opening one, going back, going home. Every screen but home, the board and the opening of a pack has one shape, a poster with a black slab.
//
// A screen registers itself:  VIEW.name = (...args) => ({ ink, cls, title, note, back, body, acts, wire })
//   ink     color of the screen                       title, note, body   HTML: anything a player typed goes through escapeHtml() first
//   cls     more classes for its section              acts                its buttons, see buttons.js
//   back    what the corner button does. Without it: to the page this one was opened from. null: there is no way back
//   start   where it leads without `back` when no page opened this one, after a board for example. Without it: home
//   once    true: nobody comes back to it from the page it opens, like a present or a result
//   wire    (section) => ... once it is in the page   keep                true: when the screen is open already its body stays, only the rest is new
// and opens with openScreen('name', ...args). screens/routes.js has to know which module makes it.
//
// `body` is wrapped in <div class="in">. Upright that wrapper isn't there (display: contents); on a phone on its side it is the
// left panel, a container of its own with --slab: 0, and the slab and buttons stand beside it. So size art with cqw and cqh, and it fits both.
import { $ } from '../lib/dom.js';
import { afterPaint } from './after-paint.js';
import { app, inkColor } from './app-element.js';
import { buttonRow, wireButtons } from './buttons.js';
import { currentScreen } from './current-screen.js';
import { showHome } from './home-slot.js';
import { CLOSE } from './icons.js';
import { loadForPlayer, moduleOfScreen } from './screen-loader.js';
import { closeSheet, isSheetOpen, leaveSheet } from './sheet.js';
import { colorAround, fitWindow, onShow, showScreen } from './show-screen.js';
import { fitScreen } from './text-fit.js';

/** Every screen that was loaded: name -> the function that describes it. */
export const VIEW = {};

/* ---------- back ---------- */
const waysBack = {}; // screen -> what back does there
/** Where back leads from a screen that openScreen() doesn't make: the board, the poster after it and the like. null: nowhere. */
export const setBack = (id, goThere) => {
  waysBack[id] = goThere;
};

/* The pages between home and the one in front, in the order they were opened: { id, args, isPassing }. A page is in here once, so nobody can go round in a circle.
   isPassing: a form, a screen without a way back, or one that is shown only once. Nobody returns to those. Home and a board begin anew. */
const trail = [];
let beganAtHome = true;
onShow(id => {
  if (id !== 'home' && id !== 'play') return;
  trail.length = 0;
  beganAtHome = id === 'home';
}, true);
/** Was this page opened on the way here? */
export const isOnTrail = id => trail.some(page => page.id === id);
/** This page is left, and everything that was opened from it. */
function leaveTrail(id) {
  const at = trail.findIndex(page => page.id === id);
  if (at >= 0) trail.length = at;
}
function addToTrail(id, args, isPassing) {
  leaveTrail(id);
  trail.push({ id, args, isPassing });
}
/** The open page shows something else without having been opened anew, like another month: who comes back to it opens it with these. */
export const nowShows = (id, ...args) => {
  const page = trail.find(page => page.id === id);
  if (page) page.args = args;
};
/** To the page this one was opened from, past the forms and presents in between. start: see `start` above. */
export function toPageBefore(start) {
  const page = trail.findLast(({ isPassing }) => !isPassing);
  if (page) openScreen(page.id, ...page.args);
  else if (beganAtHome || !start) goHome();
  else start();
}

/** What the corner button, Escape and the phone's back gesture do: closes a sheet first, then leaves the screen. False when there is nothing to go back to. */
export function goBack() {
  if (isSheetOpen()) {
    leaveSheet();
    return true;
  }
  const { id } = currentScreen;
  if (id === 'home') return false;
  const wayBack = waysBack[id];
  if (wayBack === null) return true;
  leaveTrail(id);
  (wayBack || (() => goHome()))();
  return true;
}
addEventListener('keydown', event => {
  if (event.key === 'Escape' && goBack()) event.preventDefault();
});

/* ---------- opening ---------- */
let trip = 0; // goes up with every screen that is asked for, so one whose module comes late doesn't open over a later one
/** Another screen opens by hand: whatever is still loading may not open over it any more. */
export const startTrip = () => {
  closeSheet();
  trip++;
};

/** The posters. poster: that one, 0 level, 1 daily, 2 modes, 3 cards, 4 outfits, 5 friends. Without it, the one that was there. */
export const goHome = poster => {
  startTrip();
  showHome(poster);
};

const makeSection = id =>
  app.insertBefore(Object.assign(document.createElement('section'), { id, hidden: true }), $('#wipe'));

const slabHtml = ({ title, note, back }) =>
  title
    ? `<div class="slab${back === null ? ' lone' : ''}"><b role="heading" aria-level="1" tabindex="-1">${title}</b><i>${note || ''}</i></div>`
    : '';
const cornerHtml = ({ back }) => (back === null ? '' : `<button class="corner" aria-label="Back">${CLOSE}</button>`);

function fillSection(section, view) {
  const rest = `${slabHtml(view)}${view.acts ? buttonRow(view.acts) : ''}${cornerHtml(view)}`;
  if (view.keep && currentScreen === section) {
    section.querySelectorAll(':scope>:is(.slab,.acts,.corner)').forEach(element => element.remove());
    section.insertAdjacentHTML('beforeend', rest);
  } else section.innerHTML = `<div class="in">${view.body || ''}</div>${rest}`;
}
/**
 * The section's class and variables. After what was there is gone, and only what differs: everything in it hears of these two, and taking away the button
 * that has the focus made the browser style all of it once more.
 */
function styleSection(section, { ink, cls, acts }) {
  const className = `scr${acts ? ' has' : ''} ${cls || ''}`;
  if (section.className !== className) section.className = className;
  for (const [name, value] of [
    ['--ink', inkColor(ink)],
    ['--an', String(acts?.length || 0)],
  ])
    if (section.style.getPropertyValue(name) !== value) section.style.setProperty(name, value);
}
/** What the window around the game takes on. A screen on paper or black has the color of its first colored part. */
const colorOf = (section, { ink }) =>
  /^(paper|k)$/.test(ink)
    ? section.querySelector('.in [style*="--c:"]')?.style.getPropertyValue('--c').trim() || 'k'
    : ink;

/** Opens VIEW[id](...args) and returns its section. When its module is still on the way it returns a promise of that. Null when there is nothing to show. */
export function openScreen(id, ...args) {
  const mine = ++trip;
  if (!VIEW[id])
    return loadForPlayer(moduleOfScreen(id)).then(module => {
      if (!module || mine !== trip) return null;
      return VIEW[id] ? openScreen(id, ...args) : console.error('No screen ' + id);
    });
  closeSheet();
  const view = VIEW[id](...args);
  if (!view) return null;
  const section = $('#' + id) || makeSection(id);
  waysBack[id] = view.back === undefined ? () => toPageBefore(view.start) : view.back;
  fillSection(section, view);
  styleSection(section, view);
  if (view.acts) wireButtons(section, view.acts);
  const corner = section.querySelector(':scope>.corner'),
    title = section.querySelector('.slab b');
  addToTrail(id, args, view.once || view.back === null || !!section.querySelector('form'));
  if (corner) corner.onclick = goBack;
  colorAround(colorOf(section, view));
  if (currentScreen === section) {
    fitWindow(section);
    fitScreen(section, true);
  } else showScreen(id, false, true);
  view.wire?.(section);
  if (title && !section.querySelector('form')) focusTitle(title);
  return section;
}

/** Puts the focus on the title of a new screen once that has been drawn, so the tap doesn't wait for it. */
export function focusTitle(title) {
  const screen = currentScreen;
  afterPaint(() => {
    if (currentScreen === screen && title.isConnected && !isSheetOpen() && !screen.contains(document.activeElement))
      title.focus({ preventScroll: true });
  });
}
