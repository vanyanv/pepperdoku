// Hardcore: a double tap, a hold and the Pepper tool only pick a square. Nothing counts before the answer to one question, so a slip of the finger never ends a run.
import { $ } from '../lib/dom.js';
import { audio } from '../sound/game-sounds.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { light, plain } from './board-highlight.js';
import { playScreen } from './board-markup.js';
import { focusSquare } from './board-squares.js';
import { squareName, view } from './board-state.js';
import { howManyLeft, say } from './board-words.js';

/** Is the question on the screen, and is it about this square? */
export const isAsking = () => picked >= 0;
/** Is the question about this square? */
export const isPicked = i => picked === i;

let picked = -1,
  askedAt = 0;

const sureEl = $('#sure');

/** Picks a square and asks. tapped: a double tap did it, and its first tap had crossed the square off. */
export function askIfSure(i, tapped) {
  if (tapped && view.game.hist.at(-1)?.every(e => e[0] === i)) E.undo(); // the first tap of the two had crossed it off
  picked = i;
  askedAt = performance.now();
  light(k => (k === i ? ' tgt gp' : ''));
  sureEl.hidden = false;
  playScreen.classList.add('asks');
  $('#sureT').textContent = 'Is she here?';
  ui.feel('light');
  audio.play('hint');
  say(`${squareName(i)}. Are you sure?`);
  if (performance.now() - view.touchedAt > 900)
    setTimeout(() => {
      if (picked === i) sureEl.querySelector('[data-sure=no]').focus({ preventScroll: true });
    }, 30);
}

/** Takes the question away without an answer, and says which square it was about, or -1. */
export function dropQuestion() {
  if (picked < 0) return -1;
  const i = picked,
    had = sureEl.contains(document.activeElement);
  picked = -1;
  sureEl.hidden = true;
  playScreen.classList.remove('asks');
  plain();
  if (had && view.cells[i]) focusSquare(i);
  return i;
}

sureEl.addEventListener('click', e => {
  const b = e.target.closest('[data-sure]');
  if (!b || performance.now() - askedAt < 280) return; // the first moment doesn't count: that tap was meant for what was there before
  const i = dropQuestion();
  if (i < 0) return;
  if (b.dataset.sure === 'yes') E.guess(i, false, true);
  else {
    ui.feel('light', 1);
    say(howManyLeft());
  }
});
