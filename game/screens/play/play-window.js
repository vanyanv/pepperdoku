// The board may use a computer's whole window, and how to leave it.
import { E } from '../../state/game.js';
import { app } from '../../ui/app-element.js';
import { onShow } from '../../ui/show-screen.js';
import { moves } from '../../ui/motion-slot.js';
import { fitScreen } from '../../ui/text-fit.js';
import { goHome } from '../../ui/open-screen.js';
import { view } from '../../board/board-state.js';
import { stopEnd } from './board-ending.js';

/** The board may use the whole window; every other screen keeps its column. Changed before a screen is measured, never after. */
export const useWholeWindow = on => {
  if (app.classList.contains('field') !== on && (!on || innerWidth > 480)) app.classList.toggle('field', on);
};

onShow(id => {
  if (id !== 'play' && app.classList.contains('field') && !moves.opening?.()) {
    useWholeWindow(false);
    fitScreen();
  }
}, true);

/** The poster of the home screen this board belongs to. */
export const homePoster = () => ({ d: 1, l: 1, x: 2, e: 2, h: 2 })[view.game.mode] || 0;

/** Ends the board and goes to poster i of the home screen. */
export const leave = i => {
  stopEnd();
  E.quit();
  view.game = null;
  useWholeWindow(false);
  goHome(i);
};
