// The game on the home screen: whether this browser can put it there, and the card that says how.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { native } from '../platform/iphone.js';
import { openSheet, closeSheet, sheetRow } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { feel } from '../ui/touch-feel.js';
import { loadForPlayer } from '../ui/screen-loader.js';
import { goHome } from '../ui/open-screen.js';

let question = null; // the browser's own question, for when the player wants it
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  question = e;
});
addEventListener('appinstalled', () => {
  question = null;
});
const isThere = () => native.app || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** 'ask': the browser can do it. 'tell': only the player can, so they are told how. '': it is there already, or it can't be. */
export const way = () => (isThere() ? '' : question ? 'ask' : isApple() ? 'tell' : '');
/** On an iPhone the icon opens with a memory of its own, so a guest's game would seem gone. */
const needsAccount = () => way() === 'tell' && people.api && !people.on() && !people.young();

async function ask() {
  const event = question;
  question = null; // it can be asked only once
  if (!event) return;
  event.prompt();
  const choice = await event.userChoice.catch(() => null);
  if (choice?.outcome !== 'accepted') return;
  feel('success');
  toast('I’m on your home screen.');
}
const signUp = () =>
  loadForPlayer('signin').then(signIn =>
    signIn?.join(
      () => goHome(),
      () => goHome(),
    ),
  );
const askSheet = () => ({
  text: 'Put PepperDoku on your home screen. It opens like an app, also without a connection.',
  rows: sheetRow('n', 'Not now') + sheetRow('y', 'Add to home screen', '', 'go'),
  yes: ask,
});
const signUpSheet = () => ({
  text: 'I can live on your home screen. Sign up first, because on an iPhone the new icon starts from zero. Log in there, and everything is back.',
  rows: sheetRow('n', 'Not now') + sheetRow('y', 'Sign up', 'or log in', 'go'),
  yes: signUp,
});
const tellSheet = () => ({
  text: `Tap Share in your browser, then “Add to Home Screen”.${people.on() ? ' Log in there once, and everything is back.' : ''}`,
  rows: sheetRow('n', 'Got it', '', 'go'),
});
/** Opens the card, unless there is nothing to do. */
export function open() {
  const how = way();
  if (!how) return;
  const { text, rows, yes } = how === 'ask' ? askSheet() : needsAccount() ? signUpSheet() : tellSheet();
  openSheet(`<h2 class="ask2">Keep me close?</h2><p>${text}</p>${rows}`, {
    n: closeSheet,
    y: () => {
      closeSheet();
      yes();
    },
  });
}
/** Once, for somebody who keeps coming back and whose game is safe on an account. Answers true when the card came up. */
export function offer() {
  const s = E.S;
  if (s.set.put || s.lvl < 8 || !people.on() || !way()) return false;
  s.set.put = true;
  E.save();
  open();
  return true;
}
/** Asks the browser not to clear the game when room runs low. Firefox would put a question over the board for it. */
export async function keep() {
  try {
    if (
      native.app ||
      E.S.lvl < 3 ||
      /Firefox/.test(navigator.userAgent) ||
      !navigator.storage?.persist ||
      (await navigator.storage.persisted())
    )
      return;
    await navigator.storage.persist();
  } catch {}
}
