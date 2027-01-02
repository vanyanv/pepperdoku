// How a run ended: how far it came, and the last board with the wrong guess and where she really was.
import { escapeHtml } from '../../lib/text.js';
import { plural } from '../../lib/numbers.js';
import { answerColumn } from '../../rules/board-logic.js';
import { byRun } from '../../rules/hardcore-ladder.js';
import { formatClock } from '../../lib/dates.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { headAddress } from '../../parts/pepper-pictures.js';
import { LOOKS } from '../../board/board-inks.js';
import { choosePrints, patchesOf } from '../../board/board-prints.js';
import { printed } from '../../board/board-drawing.js';
import { nth } from '../../rules/ranks.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { canCompete, isOpen, signUpButton } from '../../parts/mode-pieces.js';
import { knownStanding, leaveBoard, playedBoard, sendGuesses, startNewRun } from './hardcore-run.js';
import { runInWords, shareOfRun } from './hardcore-words.js';
import { MODES_POSTER, leaderboardButton } from './start-screen.js';

const FOUND = 2; // in the engine's list of squares

/** Called by the board when the one life is gone. */
export function showFallen() {
  const board = E.G,
    played = playedBoard();
  if (!played || !board) {
    leaveBoard();
    return;
  }
  const { n: size, r: regions, s: solution } = board,
    guess = [...board.bad].findIndex(Boolean),
    { at: clashesWith, text: reason } = E.clash(guess),
    peppers = Array.from({ length: size }, (_, line) => line * size + answerColumn(solution, line)),
    isBlocked = clashesWith >= 0;
  const run = {
    boards: played.cleared,
    ms: played.ms,
    bestBefore: knownStanding()?.week,
    size,
    regions,
    guess,
    found: peppers.filter(square => board.st[square] === FOUND),
    // where she was: the Pepper that the guess ran into, else the one of its color
    pepper: isBlocked ? clashesWith : peppers.find(square => regions[square] === regions[guess]),
    reason: reason || 'She was in the same color, on the violet square.',
  };
  leaveBoard();
  openScreen('fallen', run);
}

/* ---------- the board as it was ---------- */
function boardHtml({ size, regions, found, guess, pepper }) {
  const look = LOOKS.some(([id]) => id === E.S.set.look) ? E.S.set.look : 'q',
    patches = patchesOf(regions),
    picture = printed(size, patches, look, choosePrints(size, patches, look), E.S.plain !== true),
    art = picture.art.replace(/(id="|url\(#)t/g, '$1wt'), // its own names for the prints, because the real board has them too
    face = `<img src="${headAddress()}" alt="">`;
  const rowOf = square => Math.floor(square / size),
    place = square => `style="left:${((square % size) / size) * 100}%;top:${(rowOf(square) / size) * 100}%"`,
    name = square => `row ${rowOf(square) + 1}, column ${(square % size) + 1}`;
  const others = found.filter(square => square !== pepper).map(square => `<i ${place(square)}>${face}</i>`);
  return `<div class="was" role="img" aria-label="Your guess: ${name(guess)}. She was in ${name(pepper)}." style="--n:${size}"><svg viewBox="${picture.box}" aria-hidden="true">${art}${picture.lines}</svg>${others.join('')}<i class="home" ${place(pepper)}>${face}</i><i class="guess" ${place(guess)}></i></div>`;
}

/* ---------- words ---------- */
const isBest = run => !run.bestBefore || byRun(run, run.bestBefore) <= 0;

function resultInWords(run) {
  const best = run.bestBefore;
  if (!run.boards)
    return best ? `Your best this week is ${runInWords(best)}.` : 'The next run starts with a small board again.';
  return isBest(run) ? 'Your best this week.' : `Your best this week is still ${runInWords(best)}.`;
}

/** Among friends, once the run has arrived: "3rd among your friends." Nothing when there is nobody to compare with. */
async function rankInWords() {
  await sendGuesses();
  const { rows } = await people.standings('hard', true),
    ranked = rows.filter(row => row.rank),
    me = ranked.find(row => row.me);
  if (!me || ranked.length < 2) return '';
  return me.rank === 1 ? 'You lead your friends.' : `${nth(me.rank)} among your friends.`;
}

/* ---------- the screen ---------- */
/** In the corner, too, a way leads home, so Home is only a button where there is nothing to share. */
function fallenButtons(run, share, asksToSignUp) {
  const buttons = [['Start again', startNewRun, 'go']];
  if (share) buttons.push(['Share', () => share.send(run.ms)]);
  if (asksToSignUp) buttons.push(signUpButton('hardcore'));
  else if (people.api && !people.young()) buttons.push(leaderboardButton);
  if (!share) buttons.push(['Home', () => goHome(MODES_POSTER)]);
  return buttons;
}

// run: see showFallen. Without one, somebody came here by the address
VIEW.fallen = run => {
  if (!run) {
    setTimeout(() => openScreen('hardcore'));
    return null;
  }
  audio.play('lose');
  const { boards, ms } = run,
    asksToSignUp = people.api && !people.on() && !people.young(),
    share = boards > 0 && !people.young() ? shareOfRun(boards, isBest(run)) : null, // nothing cleared is nothing to show off
    howFar = `${plural(boards, 'board')}${boards ? ` in ${formatClock(ms)}` : ' cleared'}`,
    invitation = asksToSignUp && boards ? ' Sign up to be on the leaderboard.' : '';
  return {
    ink: 'k',
    cls: 'fell',
    title: 'The run is over',
    note: escapeHtml(run.reason),
    back: () => goHome(MODES_POSTER),
    acts: fallenButtons(run, share, asksToSignUp),
    body:
      `<div class="sum"><b class="k">${boards}</b><div><b>${howFar}</b><p role="status">${resultInWords(run)}${invitation}</p></div></div>` +
      '<p class="keys"><span><i class="guess"></i>Your guess</span><span><i class="home"></i>She was here</span></p>' +
      `<div class="seat">${boardHtml(run)}</div>`,
    wire: async screen => {
      if (share)
        screen.querySelector('.acts button:nth-child(2)').onpointerdown = () => {
          share.picture().picture();
        };
      if (!boards || !canCompete() || !(people.me().pals > 0)) return;
      try {
        const rank = await rankInWords();
        if (rank && isOpen('fallen'))
          screen.querySelector('[role=status]').textContent = `${resultInWords(run)} ${rank}`;
      } catch {
        // without a connection the page says what it knows
      }
    },
  };
};
