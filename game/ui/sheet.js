// A sheet: rows from the bottom edge, over the screen that is there.
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { afterPaint } from './after-paint.js';
import { inkColor } from './app-element.js';
import { updateBehindSheet } from './behind-sheet.js';
import { currentScreen, isOpen } from './current-screen.js';
import { calm } from './display-mode.js';
import { CLOSE } from './icons.js';
import { moves } from './motion-slot.js';
import { skipStart } from './show-screen.js';
import { holdTaps } from './taps.js';
import { fitText } from './text-fit.js';
import { feel } from './touch-feel.js';

const SLIDE = 160, // ms
  LIES_STILL = 360; // ms until the screen under it may be styled anew, see updateBehindSheet()
const SHADE = 'rgba(15,13,14,.55)'; // what is over the screen behind it

let focusedBefore = null, // gets the focus back
  hasPaused = false, // the clock of the board stands still because of this sheet
  onLeave = null, // what the sheet wants to do when somebody leaves it without an answer
  onPhoneBack = null; // and what the phone's back does instead of closing it
const listeners = [];

/** listener() when a sheet comes up over a screen. */
export const onSheet = listener => {
  listeners.push(listener);
};
/** Is a sheet up? */
export const isSheetOpen = () => !$('#sheet').hidden;

const shadeFor = ink => {
  if (ink) return inkColor(ink);
  return isOpen('play') ? currentScreen.style.getPropertyValue('--ink') : SHADE;
};

const slideUp = panel =>
  skipStart(
    panel.animate(
      calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }],
      { duration: SLIDE, easing: 'cubic-bezier(.3,.7,.1,1)' },
    ),
  );

/**
 * Opens a sheet, or puts something else in the one that is there. Returns its panel.
 * html: needs an <h2> or a row, which names it for screen readers. Anything a player typed goes through escapeHtml() first.
 * wire: { name: button => ... } for every element with data-a="name"
 * options.ink: another color over the screen behind it. options.shut: runs when it is left by Escape, back or a tap outside
 * options.back: what the phone's back does, when it isn't to close the sheet
 */
export function openSheet(html, wire = {}, { ink, shut: leave, back } = {}) {
  const sheet = $('#sheet'),
    panel = $('#panel'),
    isNew = sheet.hidden;
  if (isNew) {
    focusedBefore = document.activeElement;
    if (isOpen('play')) {
      hasPaused = true;
      E.pause();
    }
  }
  sheet.style.setProperty('--ink', shadeFor(ink));
  panel.innerHTML = html;
  $('#sheet .out').innerHTML = '';
  onLeave = leave;
  onPhoneBack = back;
  holdTaps(isNew && !calm.matches ? SLIDE : 0);
  const heading = panel.querySelector('h2') || panel.querySelector('.row');
  heading.id = 'sheetT';
  if (heading.tagName === 'H2') heading.tabIndex = -1;
  sheet.hidden = false;
  if (!isNew) panel.scrollTop = 0;
  panel.querySelectorAll('[data-a]').forEach(button => {
    button.onclick = () => {
      feel('light', 1);
      wire[button.dataset.a]?.(button);
    };
  });
  panel.querySelectorAll('.fit').forEach(box => fitText(box));
  afterPaint(() => {
    if (!isNew) updateBehindSheet();
    if (heading.isConnected && !sheet.hidden && !panel.contains(document.activeElement))
      heading.focus({ preventScroll: true });
  });
  if (!isNew) return panel;
  slideUp(panel);
  setTimeout(updateBehindSheet, calm.matches ? 0 : LIES_STILL);
  if (moves.on) moves.sheet(panel);
  afterPaint(() => listeners.forEach(listener => listener()));
  return panel;
}

/** Closes the sheet, when there is one: after an answer, or because another screen opens. */
export function closeSheet() {
  const sheet = $('#sheet');
  if (sheet.hidden) return;
  holdTaps();
  sheet.hidden = true;
  onLeave = onPhoneBack = null;
  if (hasPaused) {
    hasPaused = false;
    E.resume();
  }
  const before = focusedBefore,
    screen = currentScreen;
  focusedBefore = null;
  afterPaint(() => {
    updateBehindSheet();
    if (before?.isConnected && sheet.hidden && currentScreen === screen && !screen.contains(document.activeElement))
      before.focus({ preventScroll: true });
  });
}
/** Closes it without an answer: by Escape, back or a tap outside. A sheet that asks something can hear that, see options.shut. */
export function leaveSheet() {
  const leave = onLeave;
  closeSheet();
  leave?.();
}
/** The phone's back gesture on a sheet. */
export const backFromSheet = () => (onPhoneBack || leaveSheet)();
$('#sheet .out').onclick = leaveSheet;

// The focus stays in the sheet
addEventListener('keydown', event => {
  if (event.key !== 'Tab' || $('#sheet').hidden) return;
  const all = [...$('#panel').querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(
      element => !element.disabled,
    ),
    focused = document.activeElement;
  if (!all.length) return;
  const isAtEnd = event.shiftKey ? focused === all[0] || !all.includes(focused) : focused === all.at(-1);
  if (!isAtEnd) return;
  event.preventDefault();
  (event.shiftKey ? all.at(-1) : all[0]).focus();
});

/* ---------- what is in it ---------- */
/** A large heading with an X beside it. The X is called 'close' in `wire`. */
export const sheetHead = title =>
  `<div class="mtop"><h2>${title}</h2><button class="x" data-a="close" aria-label="Close">${CLOSE}</button></div>`;
/** A row to press. name: for `wire`. note: small, at its end. className: 'go' the main one, 'quiet', 'sure' for what can't be undone, 'sm' lower */
export const sheetRow = (name, text, note = '', className = '') =>
  `<button class="row ${className}" data-a="${name}"><span>${text}</span>${note ? `<small>${note}</small>` : ''}</button>`;
/** A switch. isOn: when it isn't a setting of the saved game with this name. */
export const sheetSwitch = (name, text, isOn = E.S.set[name]) =>
  `<button class="row sm" role="switch" aria-checked="${!!isOn}" data-a="${name}"><span>${text}</span><span class="sw"></span></button>`;
