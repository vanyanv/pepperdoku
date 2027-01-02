// The page before a run: the rules, how the run that waits stands, and the buttons.
import { $ } from '../../lib/dom.js';
import { escapeHtml } from '../../lib/text.js';
import { counted } from '../../lib/numbers.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { fitTitle, makeRoomForNote } from '../../ui/text-fit.js';
import { swapButtons } from '../../ui/buttons.js';
import { canCompete, isOpen } from '../../parts/mode-pieces.js';
import {
  goOnWithRun,
  isKnownForThisAccount,
  knownStanding,
  layNextBoard,
  leaveBoard,
  startNewRun,
  startRun,
  updateStanding,
} from './hardcore-run.js';
import { runInWords, weekEndInWords } from './hardcore-words.js';

/** Hardcore lives on this poster of the home screen. */
export const MODES_POSTER = 2;
/** The list of this week's runs. */
export const leaderboardButton = ['Leaderboard', () => openScreen('table', 'hard')];

const EYES =
  '<svg viewBox="0 0 34 34" aria-hidden="true"><path fill="#0f0d0e" d="M3 32V12L5 1l8 7h8l8-7 2 11v20z"/><path fill="#dcec3a" d="M11 12a4.4 5 0 1 0 .01 0zM23 12a4.4 5 0 1 0 .01 0z"/><path d="M11 13v8M23 13v8" stroke="#0f0d0e" stroke-width="2.8"/></svg>';
/** [picture, rule, what it means] */
const RULES = [
  [EYES, 'One wrong guess ends it', 'No time limit. Think as long as you like.'],
  [
    '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M11 12a6.4 6.4 0 1 1 8 6.2V22M19 26v4" fill="none" stroke="#0f0d0e" stroke-width="5"/><path d="M4 31L31 4" stroke="#fff" stroke-width="5"/></svg>',
    'No help at all',
    'No hints, no Find Pepper, no automatic crosses.',
  ],
  [
    '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M4 18l9 9L30 7" fill="none" stroke="#0f0d0e" stroke-width="6.5"/></svg>',
    'You never have to guess',
    'Every board can be solved by thinking.',
  ],
];
const ruleHtml = ([picture, rule, meaning]) =>
  `<div class="rule">${picture}<span><b>${rule}</b><small>${meaning}</small></span></div>`;

let failure = ''; // why it can't be looked up, in words

/* ---------- words and buttons ---------- */
function bestInWords({ week, ever }) {
  if (week) return `Your best this week: ${runInWords(week)}.`;
  return ever ? `Your best ever: ${runInWords(ever)}.` : 'Every board is a bit harder than the last.';
}

/** [title, note] */
function slabWords() {
  const standing = knownStanding(),
    run = standing?.run;
  if (failure) return ['Hardcore', failure];
  if (!standing) return ['Hardcore', 'One moment…'];
  if (!run) return ['Hardcore', `How many boards can you clear?\n${bestInWords(standing)}`];
  const board = `Board ${run.boards + 1}`;
  if (run.r) return [`${board} is open`, `Its clock is running. ${run.have ? `${run.have} of ${run.n} found.` : ''}`];
  return [
    'Your run waits',
    `${runInWords(run)}. ${board} is ${run.n} by ${run.n}.\nThe clock stands still, until ${weekEndInWords(standing.ends)}.`,
  ];
}

/** A new run ends the one that waits, so this asks first when there is something to lose. */
function askForNewRun() {
  const run = knownStanding()?.run;
  if (!run?.boards) {
    startNewRun();
    return;
  }
  const kept = canCompete() ? 'It stays on the leaderboard.' : 'Your best stays.';
  openSheet(
    `<h2 class="ask2">Start over?</h2><p>This run ends with ${counted(run.boards, 'board')}. ${kept}</p>${sheetRow('y', 'Start a new run')}${sheetRow('n', 'Keep this one', '', 'go')}`,
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        startNewRun();
      },
    },
  );
}

function startButtons() {
  const list = people.api && !people.young() ? [leaderboardButton] : [];
  if (failure) return [['Try again', () => load(), 'go'], ...list];
  if (knownStanding()?.run) return [['Carry on', goOnWithRun, 'go'], ['New run', askForNewRun], ...list];
  return [['Start', startRun, 'go'], ...list];
}
const namesOf = buttons => buttons.map(([name]) => name).join();

/* ---------- the screen ---------- */
let shownButtons = ''; // their names, so they are only changed when there are others

/** Puts what is known now onto the page. */
function refresh() {
  if (!isOpen('hardcore')) return;
  const screen = $('#hardcore'),
    [title, note] = slabWords(),
    buttons = startButtons();
  screen.querySelector('.slab b').textContent = title;
  screen.querySelector('.slab i').textContent = note;
  fitTitle(screen.querySelector('.slab b'));
  if (namesOf(buttons) !== shownButtons) {
    shownButtons = namesOf(buttons);
    swapButtons(screen, buttons);
  }
  makeRoomForNote(screen);
}

/** Looks up how it stands. */
async function load() {
  try {
    await updateStanding();
    failure = '';
  } catch (error) {
    if (knownStanding() && !error.no) failure = '';
    else failure = error.told ? error.message : 'Hardcore needs a connection, because I deal every board myself.';
  }
  refresh();
}

VIEW.hardcore = () => {
  leaveBoard();
  failure = '';
  const [title, note] = slabWords(),
    buttons = startButtons();
  shownButtons = namesOf(buttons);
  return {
    ink: 'hardcore',
    cls: 'sign hcp',
    title,
    note: escapeHtml(note),
    start: () => goHome(MODES_POSTER),
    acts: buttons,
    body: `<div class="list"><div class="acchead" style="--c:var(--hardcore)"><span class="fit"><span>One life</span></span>${pepperInPose('sit', 104, -20)}</div>${RULES.map(ruleHtml).join('')}</div>`,
    wire: () => {
      load();
      layNextBoard('hardcore', 1100);
    },
  };
};
E.on('people', () => {
  if (isOpen('hardcore') && !isKnownForThisAccount()) load();
});
