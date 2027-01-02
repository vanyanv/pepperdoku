// The first step of signing up: old enough? The save only remembers the outcome, never the month and year. And the page for whoever isn't yet.
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { clearMistake, formStep, isSending, mistakeText, showMistake } from '../../parts/form-step.js';
import { leaveJoin } from '../../parts/join.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen, setBack } from '../../ui/open-screen.js';
import { afterPaint } from '../../ui/after-paint.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { currentScreen } from '../../ui/current-screen.js';

const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  YEARS = 110; // how far back the list goes

// The iPhone may answer the age question itself, a moment later. Then the screen moves on.
E.on('people', () => {
  if (people.on() || isSending() || !['age', 'email'].includes(currentScreen.id)) return;
  const step = people.entry();
  if (step !== currentScreen.id) openScreen(step);
});

/** Takes the answer after one more question: a slip of the finger would shut somebody out for a year. */
function confirmBirth(screen, month, year) {
  openSheet(
    `<h2 class="ask2">${MONTHS[month.value]} ${escapeHtml(year.value)}?</h2>${sheetRow('n', 'Change it')}${sheetRow('y', 'That’s right', '', 'go')}`,
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        try {
          openScreen(people.age(year.value, month.value));
        } catch (error) {
          showMistake(screen, mistakeText(error), month);
        }
      },
    },
  );
}
function next() {
  const screen = $('#age'),
    month = screen.querySelector('[data-m]'),
    year = screen.querySelector('[data-y]'),
    today = new Date();
  if (!month.value || !year.value) {
    showMistake(screen, 'Pick a month and a year first.', month.value ? year : month);
    return;
  }
  if ((today.getFullYear() - year.value) * 12 + today.getMonth() - month.value < 0) {
    showMistake(screen, 'That month hasn’t come yet. Pick the one you were born in.', month);
    return;
  }
  confirmBirth(screen, month, year);
}

function monthAndYear() {
  const thisYear = new Date().getFullYear(),
    months = MONTHS.map((name, i) => `<option value="${i}">${name}</option>`).join(''),
    years = Array.from({ length: YEARS }, (_, i) => `<option>${thisYear - i}</option>`).join('');
  return `<div class="two"><label><span class="vh">Month</span><select data-m autocomplete="off"><option value="">Month</option>${months}</select></label><label><span class="vh">Year</span><select data-y autocomplete="off"><option value="">Year</option>${years}</select></label></div>`;
}

VIEW.age = () => ({
  ink: 'pink',
  cls: 'sign',
  title: 'Born when?',
  note: 'Friends and sign-up have an age rule. I only remember if you’re old enough.',
  back: leaveJoin,
  body: formStep('I’m not looking', pepperInPose('shy', 96, -30), monthAndYear()),
  acts: [['Next', next, 'go']],
  wire: screen => {
    const form = screen.querySelector('form');
    form.onsubmit = event => {
      event.preventDefault();
      next();
    };
    form.onchange = () => clearMistake(screen);
    afterPaint(() => {
      if (currentScreen.id === 'age' && $('#sheet').hidden)
        screen.querySelector('.slab b').focus({ preventScroll: true });
    });
  },
});

VIEW.young = () => ({
  ink: 'leaf',
  cls: 'sign',
  title: 'Just play',
  note: 'No account yet, and that’s okay. It all stays on this device.',
  back: null,
  body: formStep('No name needed', pepperInPose('party', 112, -34)),
  acts: [['Let’s play', leaveJoin, 'go']],
  wire: () => setBack('young', leaveJoin),
});
