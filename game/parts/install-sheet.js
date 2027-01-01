// The game on the home screen: whether this browser can put it there, and the card that says how.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { native } from '../platform/iphone.js';
import * as ui from '../ui/screens.js';
const { sheet, closeSheet, row, toast, feel } = ui;

let ask = null; // the browser's own question, for when the player wants it
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  ask = e;
});
addEventListener('appinstalled', () => {
  ask = null;
});
const there = () => native.app || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const apple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** 'ask': the browser can do it. 'tell': only the player can, so they are told how. '': it is there already, or it can't be. */
export const way = () => (there() ? '' : ask ? 'ask' : apple() ? 'tell' : '');
/** On an iPhone the icon opens with a memory of its own, so a guest's game would seem gone. */
const fresh = () => way() === 'tell' && people.api && !people.on() && !people.young();
export function open() {
  const w = way(),
    join = fresh();
  if (!w) return;
  sheet(
    `<h2 class="ask2">Keep me close?</h2><p>${w === 'ask' ? 'Put PepperDoku on your home screen. It opens like an app, also without a connection.' : join ? 'I can live on your home screen. Sign up first, because on an iPhone the new icon starts from zero. Log in there, and everything is back.' : `Tap Share in your browser, then “Add to Home Screen”.${people.on() ? ' Log in there once, and everything is back.' : ''}`}</p>${row('n', w === 'tell' && !join ? 'Got it' : 'Not now', '', w === 'tell' && !join ? 'go' : '')}${w === 'ask' ? row('y', 'Add to home screen', '', 'go') : join ? row('y', 'Sign up', 'or log in', 'go') : ''}`,
    {
      n: closeSheet,
      y: async () => {
        closeSheet();
        if (join)
          return ui.need('signin').then(m =>
            m?.join(
              () => ui.home(),
              () => ui.home(),
            ),
          );
        const e = ask;
        ask = null;
        if (!e) return;
        e.prompt();
        const c = await e.userChoice.catch(() => null);
        if (c?.outcome === 'accepted') {
          feel('success');
          toast('I’m on your home screen.');
        }
      },
    },
  );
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
