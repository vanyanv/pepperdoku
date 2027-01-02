// The poster when the last life is gone.
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import { endPoster } from '../../parts/end-poster.js';
import { ABOVE_BOARD, lastBoard, nameLastBoard, yarnBeside } from './last-board.js';
import { boardStyle, hasPatterns, view } from '../../board/board-state.js';
import { homePoster, leave, useWholeWindow } from './play-window.js';

/** The board is lost. */
export function showLost() {
  const k = view.size - view.game.found,
    e = view.game.mode === 'e',
    i = homePoster(),
    board = lastBoard(view.game, boardStyle(), hasPatterns());
  audio.play('lose');
  useWholeWindow(false);
  const s = endPoster({
    ink: 'paper',
    big: `${view.game.found} of ${view.size}`,
    art: yarnBeside(board),
    numb: ABOVE_BOARD,
    word: k > 2 ? 'No lives left' : 'So close',
    note: `You found ${view.game.found} of ${view.size}. ${e ? 'She moved to a new board.' : 'Try again: same board, turned around.'}`,
    main: e ? 'New board' : 'Try again',
    go: () => (e ? E.playEndless(true) : E.restart()),
    back: () => leave(i),
    tabs: [['Home', () => leave(i)]],
  });
  nameLastBoard(s);
}
