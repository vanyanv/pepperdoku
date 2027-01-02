// The moment between the last Pepper and the poster.
import { PEPPER } from '../../rules/board-logic.js';
import { E } from '../../state/game.js';
import { calm } from '../../ui/display-mode.js';
import { moves } from '../../ui/motion-slot.js';
import { currentScreen } from '../../ui/current-screen.js';
import { noteTap } from '../../ui/taps.js';
import { playScreen, stampEl } from '../../board/board-markup.js';
import { view } from '../../board/board-state.js';

let endT = 0,
  skip = null;

/** No poster comes any more. */
export const stopEnd = () => {
  clearTimeout(endT);
  endT = 0;
  stampEl.hidden = true;
  if (skip) {
    removeEventListener('pointerdown', skip, true);
    skip = null;
  }
};

/** Every Pepper on the board jumps once. */
export function hop() {
  if (calm.matches) return;
  if (moves.on) return moves.hop(view.cells);
  let k = 0;
  for (let i = 0; i < view.size * view.size; i++)
    if (view.game.st[i] === PEPPER)
      view.cells[i].animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-34%) scale(1.12)' },
          { transform: 'scale(1.06,.94)' },
          { transform: 'none' },
        ],
        { duration: 340, delay: k++ * 45, easing: 'steps(5)' },
      );
}

/** Shows `fn` after a moment on the board, or at the first tap. */
export function afterMoment(ms, fn) {
  stopEnd();
  const g = view.game,
    run = () => {
      stopEnd();
      if (view.game === g && E.G === g && currentScreen === playScreen) fn();
    };
  endT = setTimeout(run, calm.matches ? Math.min(ms, 500) : ms);
  setTimeout(() => {
    if (endT && view.game === g)
      addEventListener(
        'pointerdown',
        (skip = e => {
          if (currentScreen === playScreen) noteTap(e);
          run();
        }),
        true,
      );
  }, 380);
}

/** When the poster comes: win-moment.js opens it out of her square, and with less motion there is nothing to wait for. */
export const opensIn = ms => (calm.matches ? 0 : moves.on ? moves.win : ms);
