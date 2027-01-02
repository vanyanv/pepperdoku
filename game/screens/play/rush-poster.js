// The poster at the end of a rush.
import { counted } from '../../lib/numbers.js';
import { PEPPER, answerColumn } from '../../rules/board-logic.js';
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import { endPoster } from '../../parts/end-poster.js';
import { pepperCheering, ABOVE_CHEERING } from '../../parts/pepper-pictures.js';
import { postcard } from '../../parts/share-picture.js';
import { treatRowHeight, wireTreats } from '../../parts/treat-row.js';
import { earned, offer, signed } from '../../board/after-board.js';
import { boardStyle, hasPatterns, view } from '../../board/board-state.js';
import { ABOVE_BOARD, lastBoard, nameLastBoard, yarnBeside } from './last-board.js';
import { leave, useWholeWindow } from './play-window.js';

/**
 * The board of the wrong guess, small. When no rule gives the guess away, it shows where the Pepper of that color was: this board never comes back.
 */
function lastRushBoard({ n, r, s, st, bad, last, why }) {
  const look = boardStyle(),
    prints = hasPatterns();
  if (why?.text) return lastBoard({ n, r, st, bad, last, why }, look, prints);
  const her = [...Array(n).keys()].map(row => row * n + answerColumn(s, row)).find(square => r[square] === r[last]),
    cells = [...st.keys()].filter(square => r[square] === r[last]),
    shown = st.slice();
  shown[her] = PEPPER;
  const reason = { at: her, cells, out: [], text: 'color', past: 'This color’s Pepper was in the frame.' };
  return lastBoard({ n, r, st: shown, bad, last, why: reason }, look, prints);
}

/** d: how the run went. */
export function showRushOver(d) {
  const best = d.n > d.was || d.best === true,
    was = d.was ?? 0,
    most = E.S.rush.best,
    t = d.why === 'time',
    board = !t && view.game?.last >= 0 ? lastRushBoard(view.game) : '',
    paid = d.n ? earned(d.treats || 0) : '';
  audio.play(best ? 'win' : 'purr');
  const away = () => leave(2);
  useWholeWindow(false);
  const run = `${counted(d.n, 'board')}${d.n > 1 ? ' in a row' : ''}`,
    record = best && was > 0;
  let card = null;
  const picture = () =>
    (card ??= postcard({
      ink: 'marigold',
      big: String(d.n),
      title: record ? `New best! ${run}` : run,
      by: signed('Pepper Rush'),
    }));
  const s = endPoster({
    ink: 'marigold',
    art: board ? yarnBeside(board) : pepperCheering(),
    numb: board ? ABOVE_BOARD : ABOVE_CHEERING,
    lift: board && paid ? treatRowHeight() : 0,
    big: d.n,
    word: best ? 'New best!' : t ? 'Time’s up' : d.n ? 'Good run' : 'One more go?',
    note: `${t ? '' : 'A wrong guess ends a rush. '}${counted(d.n, 'board')} done.${best ? (was ? ` Your best before was ${was}.` : '') : most ? ` Your best is ${most}.` : ''}`,
    main: 'Rush again',
    extra: paid,
    go: () => E.rush(),
    back: away,
    tabs: [
      ...(d.n
        ? [
            [
              'Share',
              () =>
                picture().send(
                  `PepperDoku Rush: ${run}${record ? ', my new best' : ''}. Can you beat it?`,
                  `rush#${d.n}`,
                ),
            ],
          ]
        : []),
      ['Home', away],
    ],
  });
  if (board) nameLastBoard(s);
  wireTreats(s, ['Rush again', () => E.rush()]);
  if (d.n) offer(s, picture);
}
