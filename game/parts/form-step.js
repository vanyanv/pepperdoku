// A step with a form, as in signing up: a big word, Pepper, a white field to type in, and what went wrong above it.
import { people } from '../state/account/account.js';
import { calm } from '../ui/display-mode.js';
import { feel } from '../ui/touch-feel.js';
import { openScreen } from '../ui/open-screen.js';
import { poseAddress } from './pepper-pictures.js';
import { fitScreen } from '../ui/text-fit.js';

/**
 * The page of a step.
 * @param {string} word the big word on top, HTML
 * @param {string} art Pepper below it, HTML
 * @param {string} form the fields, HTML. They get room for a mistake above them. A list (<dl>) stands there as it is
 */
export function formStep(word, art, form = '') {
  const field =
    !form || form.startsWith('<dl')
      ? form
      : `<form class="form" novalidate><p class="err" role="alert" hidden></p>${form}<button hidden></button></form>`;
  return `<div class="step"><div class="top"><span class="fit rword"><span>${word}</span></span>${art}</div>${field}</div>`;
}

/* ---------- what went wrong ---------- */
/** What the server says, and what to do next, where it doesn't say that itself. */
const WHAT_NEXT = [
  [/already has that name/, ' Try another one.'],
  [/doesn’t look right/, ' Check it and try again.'],
  [/code has run out/, ''],
  [/has 6 digits/, ' Type all of them.'],
];
/** An error in words that end with what to do next. */
export function mistakeText(error) {
  const text = people.why(error),
    next = WHAT_NEXT.find(([pattern]) => pattern.test(text));
  return text + (next?.[1] || '');
}

const SHAKE = [
  { transform: 'none' },
  { transform: 'translateX(-10px)' },
  { transform: 'translateX(9px)' },
  { transform: 'none' },
];
/** Pepper is puzzled and says what to do next. field: the one that gets the focus. */
export function showMistake(screen, text, field) {
  const message = screen.querySelector('.err'),
    pepper = screen.querySelector('.who');
  message.textContent = text;
  message.hidden = false;
  if (pepper) {
    pepper.dataset.was ||= pepper.getAttribute('src');
    pepper.src = poseAddress('puzzled');
  }
  feel('error', 1);
  fitScreen(screen);
  if (!calm.matches) screen.querySelector('.form').animate(SHAKE, { duration: 220, easing: 'ease-in-out' });
  field?.focus({ preventScroll: true });
}
/** Takes the mistake away again, and Pepper looks as before. */
export function clearMistake(screen) {
  const message = screen.querySelector('.err'),
    pepper = screen.querySelector('.who');
  if (message.hidden) return;
  message.hidden = true;
  if (pepper?.dataset.was) {
    pepper.src = pepper.dataset.was;
    delete pepper.dataset.was;
  }
  fitScreen(screen);
}

/* ---------- typing and sending ---------- */
/** The field answers Enter and forgets the last mistake as soon as somebody types. The keyboard comes up where phones allow it. Returns the field. */
export function wireForm(screen, send) {
  const form = screen.querySelector('form'),
    field = form.querySelector('input');
  form.onsubmit = event => {
    event.preventDefault();
    send();
  };
  form.addEventListener('input', () => clearMistake(screen));
  field.focus({ preventScroll: true });
  return field;
}

let sending = false;
/** Whether an answer is on its way. Every form waits for it: there is one request at a time. */
export const isSending = () => sending;
/** Runs `request` while every form waits. */
export async function holdForms(request) {
  sending = true;
  try {
    return await request();
  } finally {
    sending = false;
  }
}
/**
 * Sends what was typed. The button says what is happening, and is itself again after a mistake.
 * @param {HTMLElement} screen
 * @param {string} label what the button says meanwhile
 * @param {() => Promise} request may have left the screen when it is done
 * @param {HTMLElement} field gets the focus after a mistake
 */
export async function sendForm(screen, label, request, field) {
  if (sending) return;
  const button = screen.querySelector('.acts .go'),
    before = button.textContent;
  button.textContent = label;
  button.setAttribute('aria-disabled', 'true');
  try {
    await holdForms(request);
  } catch (error) {
    if (screen.inert || screen.hidden) return;
    if (error?.young) openScreen('young');
    else showMistake(screen, mistakeText(error), field);
  } finally {
    if (button.isConnected) {
      button.textContent = before;
      button.removeAttribute('aria-disabled');
    }
  }
}
