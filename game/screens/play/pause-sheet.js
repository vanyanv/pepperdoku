// The pause sheet, and the way from it to Settings and back.
import { $ } from '../../lib/dom.js';
import { counted } from '../../lib/numbers.js';
import { RULES } from '../../rules/modes.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { flipped, night, setNight } from '../../ui/night-mode.js';
import { currentScreen } from '../../ui/current-screen.js';
import { goHome, openScreen } from '../../ui/open-screen.js';
import { loadForPlayer, moduleOfScreen } from '../../ui/screen-loader.js';
import { closeSheet, isSheetOpen, openSheet, sheetRow } from '../../ui/sheet.js';
import { showScreen } from '../../ui/show-screen.js';
import { poseAddress } from '../../parts/pepper-pictures.js';
import { playScreen, timeEl } from '../../board/board-markup.js';
import { duel, risk } from '../../board/board-slots.js';
import { isDuel, isHardcore, isOver, isRush, view } from '../../board/board-state.js';
import { measure } from '../../board/board-squares.js';
import { clockGoesOn, noClock, showTime, title } from '../../board/board-status.js';
import { letGo } from '../../board/board-touch.js';
import { howManyLeft, say } from '../../board/board-words.js';
import { dropQuestion, isAsking } from '../../board/hardcore-question.js';
import { how } from '../../board/how-to-play-sheet.js';
import { styleName, styles } from '../../board/style-sheet.js';
import { stopEnd } from './board-ending.js';
import { homePoster, leave, useWholeWindow } from './play-window.js';

/** Pause, or whatever the way back means right now. */
export function pause() {
  if (isOver() || currentScreen !== playScreen) return;
  if (!$('#sheet').hidden) return closeSheet();
  letGo();
  if (isAsking()) {
    dropQuestion();
    return say(howManyLeft());
  }
  if (isDuel()) return duel.leave();
  menu();
}

const wayOut = () => ['Home', 'Back to Daily', 'Back to Modes'][homePoster()];

const SETTINGS_BOARD_TAB = 1;
/** Settings over the paused board, and back to it. The board stays as it is; whoever goes home from there leaves it, as always. */
async function moreSettings() {
  const game = E.G;
  if (!(await loadForPlayer(moduleOfScreen('settings')))) return;
  if (!isSheetOpen() || E.G !== game) return; // it took a while, and the player has gone on
  openScreen('settings', () => backToBoard(game), SETTINGS_BOARD_TAB);
  E.pause(); // closing the sheet had let the clock run
}
function backToBoard(game) {
  if (!game || E.G !== game || view.game !== game) return goHome(); // another tab or phone had moved on
  useWholeWindow(true);
  timeEl.hidden = noClock();
  showScreen('play', true);
  measure();
  showTime(true);
  menu();
}

/** [the heading, a line under it]. Where the clock goes on, nothing says that the board is paused. */
function pausedInWords() {
  if (isHardcore()) return ['The clock keeps running', 'It only stands still between two boards.'];
  if (clockGoesOn()) return ['The clock keeps running', 'A break is added to your time, 5 minutes at most.'];
  return [`${isRush() ? 'Rush' : title()} is paused`, ''];
}
/** All the help this player has. The buttons only say what this board still allows. */
const helpInWords = () =>
  RULES[view.game.mode].help && !E.learning
    ? `You have ${counted(E.S.hints, 'hint')} and ${counted(E.S.finds, 'find')}.`
    : '';
const aboutLeaving = () => (isRush() ? 'Ends this rush' : clockGoesOn() ? 'The clock runs on' : 'Your board waits');

let tune = false; // the music was on when Sound was switched off here

function menu() {
  const btn = (a, t, note = '', c = '') =>
      `<button class="btn ${c}" data-a="${a}"><span>${t}</span>${note && `<small>${note}</small>`}</button>`,
    flip = (a, t, on) =>
      `<button class="row" role="switch" aria-checked="${on}" data-a="${a}"><span>${t}</span><span class="sw"></span></button>`,
    set = E.S.set,
    loud = () => set.sound || set.music,
    [heading, more] = pausedInWords(),
    about = [more, helpInWords()].filter(Boolean).join(' '),
    goHomeFromHere = () => {
      const i = homePoster();
      closeSheet();
      leave(i);
    };
  openSheet(
    `<div class="pausing"><h2>${heading}</h2>${about && `<p>${about}</p>`}${flip('sound', 'Sound', loud())}${flip('night', 'Night mode', night())}${sheetRow('look', 'Board style', styleName())}${sheetRow('how', 'How to play')}${sheetRow('more', 'More settings')}<div class="btns">${isRush() || isHardcore() ? '' : btn('restart', 'Restart')}${btn('home', wayOut(), aboutLeaving())}${btn('go', 'Keep going', '', 'go')}</div></div>`,
    {
      sound: b => {
        if (loud()) {
          tune = set.music;
          set.sound = set.music = false;
        } else {
          set.sound = true;
          set.music = tune;
        }
        E.save();
        E.emit('set', 'sound');
        b.setAttribute('aria-checked', loud());
      },
      look: () => styles(menu),
      night: b => {
        set.night = flipped();
        E.save();
        setNight(set.night);
        people.changed();
        b.setAttribute('aria-checked', night());
      },
      how: () => how(menu),
      more: moreSettings,
      go: closeSheet,
      home: () => {
        if (isHardcore()) {
          closeSheet();
          stopEnd();
          return risk.leave();
        }
        goHomeFromHere();
      },
      restart: () => {
        openSheet(
          `<h2 class="ask2">Start this board again?</h2><p>${E.G.shown.length ? 'Your own marks go. The Pepper that Find Pepper showed you stays.' : 'Everything you marked goes.'} Lives, hints and the time stay as they are.</p><div class="btns">${btn('yes', 'Restart', '', 'erase')}${btn('go', 'Keep going', '', 'go')}</div>`,
          {
            yes: () => {
              closeSheet();
              E.restart();
            },
            go: closeSheet,
          },
        );
        $('#sheet .out').innerHTML = `<img src="${poseAddress('curl')}" alt="">`;
      },
    },
    { back: isRush() || isHardcore() ? undefined : goHomeFromHere }, // the phone's back once more goes home, where the board can be kept
  );
  $('#sheet .out').innerHTML = `<img src="${poseAddress('curl')}" alt="">`;
}

$('#pause').onclick = pause;

document.addEventListener('visibilitychange', () => {
  if (document.hidden && currentScreen === playScreen && !isOver() && $('#sheet').hidden) {
    letGo();
    if (!isDuel() && !isHardcore()) menu();
  }
});
