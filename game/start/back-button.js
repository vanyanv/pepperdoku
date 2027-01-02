// The phone's back gesture and the browser's back button.
// One entry in the history stands for "not on the home screen", nor on the hello, where somebody new may want to go back to where they came from.
// Going back uses it up, and it is put back when there is still something to go back from.
import { people } from '../state/account/account.js';
import { isOpen } from '../ui/current-screen.js';
import { goBack } from '../ui/open-screen.js';
import { backFromSheet, isSheetOpen, onSheet } from '../ui/sheet.js';
import { onShow } from '../ui/show-screen.js';

const canGoBack = () => (!isOpen('home') && !isOpen('hello')) || isSheetOpen();

/** Adds our entry when there is something to go back from and it isn't there yet. */
export function markHistory() {
  if (!canGoBack() || history.state?.pd) return;
  try {
    history.pushState({ pd: 1 }, '');
  } catch {} // some browsers refuse after many in a short time: then back leaves the game
}

/** Gives the entry we are on a state, and a new address if there is one. An entry without a state is a link that was opened just now, and not the back button. */
export function claimHistory(address) {
  if (!address && history.state) return;
  try {
    history.replaceState(history.state || { pd: 0 }, '', address);
  } catch {}
}

/** Listens for back, and keeps our entry in the history. */
export function followBackButton() {
  onShow(markHistory);
  onSheet(markHistory);
  addEventListener('popstate', () => {
    if (!history.state || people.linked()) return; // a link, see sent-links.js
    if (history.state.pd) return;
    if (canGoBack()) {
      if (isSheetOpen()) backFromSheet();
      else goBack();
      markHistory();
    } else history.back();
  });
}
