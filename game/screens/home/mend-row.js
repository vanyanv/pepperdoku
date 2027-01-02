// The row on the Daily poster while a missed day can still save the days in a row: which day it is, and a button that opens it.
import { dayInWords } from '../../lib/dates.js';
import { E } from '../../state/game.js';
import { page } from '../../state/first-steps.js';
import { feel } from '../../ui/touch-feel.js';
import { elementsOf } from './poster-elements.js';

const { poster } = elementsOf('daily'),
  slot = poster.querySelector('.slot');
let shown = '';

/** True when it came, went, or names another day: the poster is laid out again then. */
export function showMend() {
  const mend = page('daily') && E.mend(),
    isTodayDone = !!E.S.daily[E.dayKey()],
    now = mend ? `${mend.day} ${mend.days} ${isTodayDone}` : '';
  if (now === shown) return false;
  shown = now;
  poster.classList.toggle('fed', !!mend);
  // one lime button on a poster: today's puzzle, then the missed one
  poster.querySelector('.twin span').classList.toggle('go', !mend || !isTodayDone);
  if (!mend) {
    slot.innerHTML = '';
    return true;
  }
  const day = dayInWords(mend.day, { month: 'short', day: 'numeric' });
  slot.innerHTML = `<span class="treats mend"><small>You missed ${day}. Play it to get back to ${mend.days} days in a row.</small><button class="btn small${isTodayDone ? ' go' : ''}">Play ${day}</button></span>`;
  slot.querySelector('button').onclick = () => {
    feel('light', 1);
    E.playLate(mend.day);
  };
  return true;
}
