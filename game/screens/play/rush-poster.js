// The poster at the end of a rush.
import { counted } from '../../lib/numbers.js';
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import { endPoster } from '../../parts/end-poster.js';
import { pepperCheering, ABOVE_CHEERING } from '../../parts/pepper-pictures.js';
import { postcard } from '../../parts/share-picture.js';
import { wireTreats } from '../../parts/treat-row.js';
import { earned, offer, signed } from '../../board/after-board.js';
import { leave, useWholeWindow } from './play-window.js';

/** d: how the run went. */
export function showRushOver(d) {
  const best = d.n > d.was || d.best === true,
    was = d.was ?? 0,
    most = E.S.rush.best,
    t = d.why === 'time';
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
    art: pepperCheering(),
    numb: ABOVE_CHEERING,
    big: d.n,
    word: best ? 'New best!' : t ? 'Time’s up' : d.n ? 'Good run' : 'One more go?',
    note: `${t ? '' : 'A wrong guess ends a rush. '}${counted(d.n, 'board')} done.${best ? (was ? ` Your best before was ${was}.` : '') : most ? ` Your best is ${most}.` : ''}`,
    main: 'Rush again',
    extra: d.n ? earned(d.treats || 0) : '',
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
  wireTreats(s, ['Rush again', () => E.rush()]);
  if (d.n) offer(s, picture);
}
