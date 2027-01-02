// The poster when the last life is gone.
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { lastBoard } from '../../board/board-answers.js';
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
  const s = ui.end({
    ink: 'paper',
    big: `${view.game.found} of ${view.size}`,
    art: ui.still(ui.poseOf('yarn'), '1100/1086', 'var(--yarn)', 'auto', 'calc(var(--slab) - 2cqh)') + board,
    numb: 'calc(var(--slab) + var(--lost))',
    word: k > 2 ? 'No lives left' : 'So close',
    note: `You found ${view.game.found} of ${view.size}. ${e ? 'She moved to a new board.' : 'Try again: same board, turned around.'}`,
    main: e ? 'New board' : 'Try again',
    go: () => (e ? E.playEndless(true) : E.restart()),
    back: () => leave(i),
    tabs: [['Home', () => leave(i)]],
  });
  const b = s.querySelector('.poster');
  b.setAttribute(
    'aria-label',
    `${b.getAttribute('aria-label')}. ${b.querySelector('.lastb').getAttribute('aria-label')}`,
  ); // a button says only its own label
}
