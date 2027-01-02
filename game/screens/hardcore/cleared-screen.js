// A board of a run is cleared: how far it is now, and what comes next.
import { $ } from '../../lib/dom.js';
import { numberWord } from '../../lib/numbers.js';
import { formatClock } from '../../lib/dates.js';
import { ABOVE_CHEERING, pepperCheering } from '../../parts/pepper-pictures.js';
import { endPoster } from '../../parts/end-poster.js';
import { openScreen } from '../../ui/open-screen.js';
import { earned, offer } from '../../board/after-board.js';
import { step } from '../../rules/hardcore-ladder.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { isOpen } from '../../parts/mode-pieces.js';
import { wireTreats } from '../../parts/treat-row.js';
import { goOnWithRun, knownStanding, layNextBoard, leaveBoard, playedBoard, sendGuesses } from './hardcore-run.js';
import { shareOfRun } from './hardcore-words.js';

/** Is the run the best of this week now? The server may still count up to a second more than this page does. */
function isBestSoFar(cleared, ms) {
  const best = knownStanding()?.week;
  if (cleared < 2) return false;
  return !best || cleared > best.boards || (cleared === best.boards && ms < best.ms + 1000);
}

/** Called by the board when its last Pepper is found. */
export function showCleared() {
  const board = playedBoard();
  if (!board) {
    leaveBoard();
    return;
  }
  const cleared = board.cleared + 1,
    { n: size } = step(cleared),
    toStart = () => openScreen('hardcore');
  let ms = board.ms + E.elapsed();
  const isBest = isBestSoFar(cleared, ms);
  leaveBoard();
  const paid = E.prize('hardcore'),
    share = people.young() ? null : shareOfRun(cleared, isBest),
    timeInWords = () => (isBest ? `Your best this week: ${formatClock(ms)}` : `${formatClock(ms)} so far`);
  const screen = endPoster({
    ink: 'hardcore',
    art: pepperCheering(),
    numb: ABOVE_CHEERING,
    big: cleared,
    word: `${numberWord(cleared)} down`,
    note: `Board ${cleared + 1} is ${size} by ${size}. The clock stands still until you start it.`,
    main: 'Keep going',
    go: goOnWithRun,
    back: toStart,
    tabs: share
      ? [
          ['Share', () => share.send(ms)],
          ['Rest', toStart],
        ]
      : [['Rest here', toStart]],
    extra: `${earned(paid)}<div class="extras"><span data-sum>${timeInWords()}</span></div>`,
  });
  wireTreats(screen, ['Keep going', goOnWithRun]);
  if (share) {
    offer(screen, share.picture);
    // under the middle, also while it is pressed: a quick tap where Start was must carry on, not share
    screen.querySelector('.acts .go').style.minWidth = '58%';
  }
  layNextBoard('end', 2800, cleared);

  // the server's clock counts, and it may have heard of the last guess a little later
  const correctTime = () => {
    const run = knownStanding()?.run;
    if (run?.boards !== cleared) return;
    ms = run.ms;
    const line = isOpen('end') && $('#end [data-sum]');
    if (line) line.textContent = timeInWords();
  };
  sendGuesses().then(correctTime, () => {});
}
