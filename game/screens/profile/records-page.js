// Every record: the quickest time for each size of board, where every size is a bed, and the rest. The best of them can be shared.
import { dayInWords } from '../../lib/dates.js';
import { formatNumber } from '../../lib/numbers.js';
import { isSignedIn } from '../../parts/open-player.js';
import { postcard } from '../../parts/share-picture.js';
import { clock } from '../../rules/points.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { levelsOf } from './my-page-sections.js';
import { line, section } from './page-pieces.js';
import { BEDS, longestPerfectRun, proudestSize, quickestBySize, quickestDaily, sizeOfBed } from './play-records.js';

const { go, home, tabbed, tabs } = ui;

/** The best records as words and a picture to share, or null when there is nothing yet. */
function recordsToShare(quickest, run, rush) {
  const size = proudestSize(quickest),
    records = [
      size && {
        value: clock(quickest[size]),
        title: `My fastest ${size} by ${size}`,
        words: `${size} by ${size} in ${clock(quickest[size])}`,
      },
      run.count > 1 && {
        value: formatNumber(run.count),
        title: 'Perfect boards in a row',
        words: `${formatNumber(run.count)} perfect boards in a row`,
      },
      rush > 1 && {
        value: formatNumber(rush),
        title: 'Boards in one Rush',
        words: `${formatNumber(rush)} boards in one Rush`,
      },
    ].filter(Boolean);
  if (!records.length) return null;
  const [first, ...others] = records,
    otherWords = others.map(record => record.words).join(', '),
    name = isSignedIn() ? E.S.me.name : '',
    picture = postcard({
      ink: 'pink',
      big: first.value,
      title: first.title,
      by: [name, otherWords].filter(Boolean).join(', ') || 'My record',
    }),
    allWords = records.map(record => record.words).join(', '),
    text = others.length
      ? `My PepperDoku records: ${allWords}. Can you beat them?`
      : `My PepperDoku record: ${allWords}. Can you beat it?`;
  return { ahead: picture.ahead, send: () => picture.send(text, 'endless') };
}

function bedLine(bed, index, quickest) {
  const size = sizeOfBed(index),
    ms = quickest[size];
  return `<div class="pf-line bed ${ms ? '' : 'no'}"><i aria-hidden="true" style="--s:${22 + index * 4.6}px;--n:${size}"></i><span><b>${bed}</b>${size} by ${size}</span><strong>${ms ? clock(ms) : 'Not yet'}</strong></div>`;
}
function otherRecords(run, daily) {
  const { naps, rush, endless } = E.S;
  return section(
    'sky',
    'And the rest',
    [
      line('Peppers found', formatNumber(naps), 'Every board, of every kind'),
      line(
        'Perfect in a row',
        formatNumber(run.count),
        run.count ? levelsOf(run) : 'No mistake, no hint, no Find Pepper',
      ),
      line('Best Rush', formatNumber(rush.best), 'Boards before the clock ran out'),
      line('Fastest Daily', daily ? clock(daily.ms) : '–', daily ? dayInWords(daily.day) : 'One new one every day'),
      line('Endless boards', formatNumber(endless.won)),
    ].join(''),
  );
}

/** The view for go('records'). */
export function recordsPage(_, back = () => go('who')) {
  const quickest = quickestBySize(),
    run = longestPerfectRun(),
    share = people.young() ? null : recordsToShare(quickest, run, E.S.rush.best),
    beds = BEDS.map((bed, index) => bedLine(bed, index, quickest)).join('');
  return {
    ink: 'pink',
    cls: 'pf',
    title: 'Your records',
    back,
    note: 'Only you see this page.',
    body: tabs('records', [
      ['By size', 'pink', `<section class="pf-s beds" style="--c:var(--pink)">${beds}</section>`],
      ['The rest', 'sky', otherRecords(run, quickestDaily())],
    ]),
    acts: [['Beat one', () => go('endless'), 'go'], ['Rush', () => home(2)], ...(share ? [['Share', share.send]] : [])],
    wire: page => {
      tabbed(page);
      share?.ahead(page.querySelector('.acts button:last-child'));
    },
  };
}
