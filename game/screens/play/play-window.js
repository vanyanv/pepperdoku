// The board may use a computer's whole window, and how to leave it.
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { view } from '../../board/board-state.js';
import { stopEnd } from './board-ending.js';

/** The board may use the whole window; every other screen keeps its column. Changed before a screen is measured, never after. */
export const useWholeWindow = on => {
  if (ui.app.classList.contains('field') !== on && (!on || innerWidth > 480)) ui.app.classList.toggle('field', on);
};

ui.onShow(id => {
  if (id !== 'play' && ui.app.classList.contains('field') && !ui.moves.opening?.()) {
    useWholeWindow(false);
    ui.refit();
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
  ui.home(i);
};
