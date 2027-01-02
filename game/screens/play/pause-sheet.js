// The pause sheet.
import { $ } from '../../lib/dom.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { flipped, night, setNight } from '../../ui/night-mode.js';
import { currentScreen } from '../../ui/current-screen.js';
import { closeSheet, openSheet, sheetRow } from '../../ui/sheet.js';
import { poseAddress } from '../../parts/pepper-pictures.js';
import { playScreen } from '../../board/board-markup.js';
import { duel, risk } from '../../board/board-slots.js';
import { isDuel, isHardcore, isOver, isRush } from '../../board/board-state.js';
import { title } from '../../board/board-status.js';
import { letGo } from '../../board/board-touch.js';
import { howManyLeft, say } from '../../board/board-words.js';
import { dropQuestion, isAsking } from '../../board/hardcore-question.js';
import { how } from '../../board/how-to-play-sheet.js';
import { styleName, styles } from '../../board/style-sheet.js';
import { stopEnd } from './board-ending.js';
import { homePoster, leave } from './play-window.js';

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

let tune = false; // the music was on when Sound was switched off here

function menu() {
  const btn = (a, t, note = '', c = '') =>
      `<button class="btn ${c}" data-a="${a}"><span>${t}</span>${note && `<small>${note}</small>`}</button>`,
    flip = (a, t, on) =>
      `<button class="row" role="switch" aria-checked="${on}" data-a="${a}"><span>${t}</span><span class="sw"></span></button>`,
    set = E.S.set,
    loud = () => set.sound || set.music;
  openSheet(
    `<div class="pausing"><h2>${isHardcore() ? 'The clock keeps running' : `${isRush() ? 'Rush' : title()} is paused`}</h2>${isHardcore() ? '<p>It only stands still between two boards.</p>' : ''}${flip('sound', 'Sound', loud())}${flip('night', 'Night mode', night())}${sheetRow('look', 'Board style', styleName())}${sheetRow('how', 'How to play')}<div class="btns">${isRush() || isHardcore() ? '' : btn('restart', 'Restart')}${btn('home', wayOut(), isRush() ? 'Ends this rush' : isHardcore() ? 'The clock runs on' : 'Your board waits')}${btn('go', 'Keep going', '', 'go')}</div></div>`,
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
      go: closeSheet,
      home: () => {
        if (isHardcore()) {
          closeSheet();
          stopEnd();
          return risk.leave();
        }
        const i = homePoster();
        closeSheet();
        leave(i);
      },
      restart: () => {
        openSheet(
          `<h2 class="ask2">Start this board again?</h2><p>Everything you marked goes. Lives, hints and the time stay as they are.</p><div class="btns">${btn('yes', 'Restart', '', 'erase')}${btn('go', 'Keep going', '', 'go')}</div>`,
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
