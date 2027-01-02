// Shows what the game says to everybody, wherever the player is: a short notice, that a board is being made, and that the browser doesn't save.
import { E } from '../state/game.js';
import { toast } from '../ui/toast.js';
import { homeSaysItWaits } from '../ui/screen-loader.js';

const NOT_SAVED =
  'This browser isn’t saving your game. Check that it has room left, and that it isn’t in private mode.';
const NOT_SAVED_MS = 7000;

let saysItWaits = false; // is the notice on the screen the one from here?
let hasWarned = false; // about saving, since it last worked

/** Shows them from now on. */
export function showGameNotices() {
  E.on('toast', notice => toast(notice.text ?? notice, notice.ms));
  E.on('busy', isBusy => {
    if (isBusy) {
      if (homeSaysItWaits()) return;
      saysItWaits = true;
      toast('One moment…', 0);
    } else if (saysItWaits) {
      saysItWaits = false;
      toast('');
    }
  });
  E.on('saved', () => {
    hasWarned = false;
  });
}

/** Saves, and tells the player when the browser doesn't take it. */
export function checkSaving() {
  if (E.saveNow() !== false || hasWarned) return;
  hasWarned = true;
  toast(NOT_SAVED, NOT_SAVED_MS);
}
