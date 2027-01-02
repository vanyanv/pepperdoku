// The two of them face to face. "Ready?", "Asking…" and the countdown are one screen, `versus`; `round` is the score between two rounds.
import { $ } from '../../lib/dom.js';
import { counted, numberWord } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { E } from '../../state/game.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { feel } from '../../ui/touch-feel.js';
import { pepperInOutfit, poseAddress, outfitWorn } from '../../parts/pepper-pictures.js';
import { isOpen } from '../../parts/mode-pieces.js';
import { boardButton, hasChosenBoard, openBoardSheet, stopShuffle, surprise } from './board-choice.js';
import { drawAllExamples, exampleBoard } from './board-pictures.js';
import { duelState } from './duel-state.js';
import { boardInWords, inkOf, isFree, outfitOf, raceTime, roundGap } from './duel-words.js';
import { giveUpRace } from './race.js';
import { challenge, showReady } from './race-start.js';
import { leaveDuel } from './way-back.js';

/* ---------- the two halves ---------- */
const nameHtml = name => `<span class="fit"><span>${escapeHtml(name)}</span></span>`;
const underName = text => (text ? `<span class="rec">${text}</span>` : '');

const halfHtml = (side, ink, pepper, name, text) =>
  `<div class="half ${side}" style="--c:${inkColor(ink)}">${pepper}${nameHtml(name)}${underName(text)}</div>`;

/** They on one side, I on the other. theirs, mine: a few words under each name. The element stays open: what stands between the two comes next. */
function halvesHtml({ them, run }, theirs, mine) {
  const sleeps = run === 'run' && !them.noAnswer,
    pepper = sleeps ? `<img src="${poseAddress('curl')}" alt="">` : pepperInOutfit(outfitOf(them));
  return `<div class="split">${halfHtml(sleeps ? 'a nap' : 'a', inkOf(them), pepper, them.name, theirs)}${halfHtml('b', 'marigold', pepperInOutfit(outfitWorn()), 'You', mine)}`;
}
const COUNTDOWN = '<span class="fit num" style="visibility:hidden"><span>3</span></span>';

/* ---------- versus ---------- */
/** What stands between the two: the board that comes, or the button to choose one. */
function middleHtml({ stage, run, view: { n: size, tier } }) {
  if (stage === 'versus') return `<div class="pickb out">${exampleBoard(size)}</div>`;
  if (run === 'turn')
    return `<div class="pickb fix"><span>${exampleBoard(size)}</span><b>${boardInWords(size, tier)}</b></div>`;
  return boardButton();
}

/** The words under both names: the races before this one, and from the second round on the rounds. */
function scoresOf(race, isFirstRound) {
  if (race.stage === 'versus') {
    const [mine, theirs] = race.view.wins;
    return isFirstRound ? ['', ''] : [counted(theirs, 'round'), counted(mine, 'round')];
  }
  const { won, lost } = race.friend || race.them;
  return won || lost ? [`${lost} won`, `${won} won`] : ['', ''];
}

/** Title, words and buttons of each stage. */
function wordsOf(race) {
  const { stage, run, them, view } = race,
    name = escapeHtml(them.name),
    toList = () => openScreen('rivals'),
    all = numberWord(view.n).toLowerCase();
  if (stage === 'ready' && run === 'turn')
    return {
      title: 'Ready?',
      note: `${name}’s run is waiting. One board, first try counts.`,
      back: toList,
      acts: [
        ['Race', () => challenge(them, view, 'turn'), 'go'],
        isFree(them) ? ['Race live', () => showReady(them, '')] : ['Not now', toList],
      ],
    };
  if (stage === 'ready')
    return {
      title: 'Ready?',
      note: run
        ? `${name} ${them.noAnswer ? 'didn’t answer' : 'is asleep'}. Race now, their turn comes later.`
        : 'Same board for both. Win two rounds to win.',
      back: toList,
      acts: [
        ['Race', () => challenge(them, E.S.duel, run), 'go'],
        ['New board', () => surprise()],
        ['Change', () => openBoardSheet()],
      ],
    };
  if (stage === 'asking')
    return {
      title: 'Asking…',
      note: `Waiting for ${name}.`,
      acts: [['Never mind', () => stopWaiting(race)]],
    };
  const acts = [['Get ready', () => {}, 'off']];
  if (run === 'turn') return { title: 'One board', note: `Beat ${name}’s run.`, acts };
  if (run) return { title: 'Your run', note: `Find all ${all} as fast as you can.`, acts };
  return { title: `Round ${race.round}`, note: `First to find all ${all} wins.`, acts };
}

function stopWaiting(race) {
  const friend = race.friend || race.them;
  giveUpRace();
  showReady(friend);
}

/** Gets the page ready for its stage, also when it was already there. isNew: it was just made. */
function wireVersus(screen, { stage, run }, { isNew, isFirstRound }) {
  const board = screen.querySelector('.pickb'),
    isChoosing = stage === 'ready' && run !== 'turn';
  if (!board) return;
  if (isNew && isChoosing) hasChosenBoard(board);
  if (isChoosing) drawAllExamples(() => isOpen('versus') && !duelState.race);
  if (stage === 'versus') {
    board.classList.add('out');
    if (isFirstRound) screen.querySelectorAll('.rec').forEach(words => words.remove());
  } else stopShuffle();
  if (run === 'turn') return;
  board.disabled = stage !== 'ready';
  board.onclick = () => {
    feel('light', 1);
    openBoardSheet();
  };
}

// race: the race that is on, or what showReady in race-start.js makes up for one that isn't yet.
// The first round goes on in the page they are looking at: only the words, the buttons and the board change.
VIEW.versus = race => {
  const { stage, them, run } = race,
    isFirstRound = stage !== 'versus' || race.round < 2,
    whom = them.id + (run || ''),
    hasBoard = isOpen('versus') && !!$('#versus .pickb:not(.out)'),
    keep = isFirstRound && hasBoard && $('#versus').dataset.them === whom;
  let body = '';
  if (!keep)
    body = `${halvesHtml(race, ...scoresOf(race, isFirstRound))}${isFirstRound ? middleHtml(race) : ''}${COUNTDOWN}</div>`;
  return {
    ink: 'k',
    cls: `duel on ${stage}`,
    back: null,
    keep,
    body,
    wire: screen => {
      screen.dataset.them = whom;
      wireVersus(screen, race, { isNew: !keep, isFirstRound });
    },
    ...wordsOf(race),
  };
};

/* ---------- round ---------- */
VIEW.round = race => {
  const { view, them } = race,
    last = view.log.at(-1),
    isWon = last.won === 'me',
    gap = roundGap(last),
    [mine, theirs] = view.wins;
  let how = isWon ? '' : `${escapeHtml(them.name)} was faster. `;
  if (gap) how = `By ${gap < 1000 ? 'less than a second' : counted(Math.round(gap / 1000), 'second')}. `;
  return {
    ink: 'k',
    cls: 'duel on',
    title: `Round ${race.round - 1} is ${isWon ? 'yours' : 'lost'}`,
    note: `${how}Win two rounds to win.`,
    back: null,
    body: `${halvesHtml(race, last.them ? raceTime(last.them) : '', last.me ? raceTime(last.me) : '')}<span class="fit pt they"><span>${theirs}</span></span><span class="fit pt me"><span>${mine}</span></span></div>`,
    acts: [
      ['Next round', () => {}, 'go off'],
      ['Leave', askToLeave],
    ],
  };
};

/* ---------- leaving ---------- */
function priceOfLeaving({ run, them }) {
  if (run === 'run') return 'Your run isn’t saved then.';
  const loses = `${escapeHtml(them.name)} wins if you go.`;
  return run ? `The board opens only once. ${loses}` : `The clock keeps running, and ${loses}`;
}

/** Asks before a race is given up. */
export function askToLeave() {
  const { race } = duelState;
  if (!race) {
    E.quit();
    leaveDuel();
    return;
  }
  openSheet(
    `<h2 class="ask2">Leave the race?</h2><p>${priceOfLeaving(race)}</p>${sheetRow('y', 'Leave')}${sheetRow('n', 'Keep racing', '', 'go')}`,
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        giveUpRace();
        if (E.G) E.quit();
        openScreen('rivals');
      },
    },
  );
  $('#sheet .out').innerHTML = `<img src="${poseAddress('puzzled')}" alt="">`;
}
