// What is on a new page comes one after the other, the last piece within a third of a second. Taps work the whole time.
// Each screen that has a way of its own is in OWN_WAY, by its id; the others get their rows from the side.
import { $, $$ } from '../lib/dom.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { dealCards } from './album-motion.js';
import { inView } from './places.js';
import { animate, BOUNCY, growIn, slideIn, SOFT } from './springs.js';
import { lightsGoOn } from './wardrobe-motion.js';

const MOVES_BY_ITSELF = ['play', 'end', 'open', 'haul'],
  PEPPER_STAYS = ['one', 'packs'];

export function piecesArrive(screen) {
  if (!moves.on || currentScreen !== screen || MOVES_BY_ITSELF.includes(screen.id)) return;
  const word = screen.querySelector('.in .fit'),
    her = screen.querySelector('.in .pep,.in .who,.in .cat,.in .poster>img');
  // moved after everything below has been measured
  queueMicrotask(() => {
    if (word && !$('#packs .ghost')) wordArrives(word, screen.id === 'one' ? '0 -140%' : '0 -60%');
    if (her && !PEPPER_STAYS.includes(screen.id)) pepperArrives(her);
    slabArrives(screen.querySelector(':scope>.slab b'));
    rowArrives(screen.querySelector(':scope>.acts'), 260, 40, 20);
  });
  (OWN_WAY[screen.id] || rowsArrive)(screen);
}

/* ---------- what most pages have ---------- */
const wordArrives = (word, from) =>
  animate(
    word,
    [
      { translate: from, scale: '1.05 .6' },
      { translate: '0 0', scale: '1 1' },
    ],
    420,
    BOUNCY,
    60,
  );
const pepperArrives = her =>
  animate(
    her,
    [
      { translate: '0 34%', scale: '.94 1.1' },
      { translate: '0 0', scale: '1 1' },
    ],
    460,
    BOUNCY,
    80,
  );
function slabArrives(title) {
  if (!title) return;
  slideIn(title, '0 52px', 340, SOFT, 70);
  slideIn(title.nextElementSibling, '0 60px', 340, SOFT, 90);
}
/** A copy of a row of buttons comes up, while the row itself is in its place from the first moment and takes the taps. */
function rowArrives(row, duration, delay, step) {
  if (!row?.childElementCount) return;
  const copy = row.cloneNode(true),
    all = duration + delay + (row.childElementCount - 1) * step;
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.style.pointerEvents = 'none';
  row.after(copy);
  const hiding = animate(row, [{ opacity: 0 }, { opacity: 0 }], all, 'linear');
  hiding.onfinish = hiding.oncancel = () => copy.remove();
  [...copy.children].forEach((button, i) => slideIn(button, '0 110%', duration, SOFT, delay + i * step));
}
/** A pack comes up out of its pocket. */
const packArrives = (pack, duration, delay) =>
  animate(
    pack,
    [
      { translate: '0 105%', rotate: '14deg' },
      { translate: '0 0', rotate: '0deg' },
    ],
    duration,
    BOUNCY,
    delay,
  );

/* ---------- each screen ----------
   From here on the buttons stay where they are and only what is in them moves: a tap in the first moment finds the right one. */
const OWN_WAY = {
  packs(screen) {
    inView($$('.pick>[data-p] .art img', screen), screen).forEach(([pack], i) => packArrives(pack, 480, 70 + i * 34));
  },
  month: daysArrive,
  levels: numbersArrive,
  treats: linesArrive,
  stars: linesArrive,
  endless: linesArrive,
  album(screen) {
    const seen = inView($$('.pg-leaf:not([inert]) .pg-grid>*,.pg>.pg-grid>*,.pg-shelf>button', screen), screen),
      isShelf = seen[0]?.[0].dataset.pack;
    if (isShelf) seen.forEach(([button], i) => packArrives(button.firstChild, 460, 60 + i * 30));
    else dealCards(screen, seen);
  },
  wardrobe(screen) {
    lightsGoOn(screen);
    $$('.rail button', screen)
      .slice(0, 8)
      .forEach((button, i) => slideIn(button, '0 110%', 360, BOUNCY, 90 + i * 28));
  },
};

/** The days of the month, from today outwards. They start one after the other and end together. */
function daysArrive(screen) {
  const WEEK = 7,
    days = [...screen.querySelector('.cal').children].slice(WEEK + 1), // after the row to turn the page and the names of the days
    today = days.findIndex(day => day.classList.contains('t')),
    rowOf = i => Math.floor(i / WEEK);
  days.forEach((day, i) => {
    if (!day.matches('button')) return;
    const far = today < 0 ? i / WEEK : Math.hypot((i % WEEK) - (today % WEEK), rowOf(i) - rowOf(today));
    for (const part of day.children) growIn(part, '.2', 320, BOUNCY, 60 + far * 22, { end: 600 });
  });
}
/** The numbers of the levels, from the next one outwards. Only the nearest: with all sixty, every picture the page draws meanwhile took twice as long. */
function numbersArrive(screen) {
  const current = screen.querySelector('.cur'),
    middle = current?.getBoundingClientRect(),
    delayOf = place => (middle ? Math.hypot(place.left - middle.left, place.top - middle.top) * 0.28 : 0);
  inView($$('.nums button', screen), screen, 60)
    .filter(([button]) => button !== current)
    .map(([button, place]) => [button, delayOf(place)])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 24)
    .forEach(([button, delay]) =>
      growIn(button.querySelector('span'), '.1', 300, BOUNCY, 50 + Math.min(200, delay), { end: 700 }),
    );
  if (!current) return;
  slideIn(current.querySelector('img'), '0 80%', 520, BOUNCY, 160);
  growIn(current.querySelector('span'), '2', 380, BOUNCY, 120, { end: 700 });
}
/** Lists of things to do and to get: lines from the side, cards in their places. */
function linesArrive(screen) {
  const end = { end: 600 };
  inView($$('.line,.wish,.three .kard,.seg,.cap', screen), screen, 16).forEach(([element], i) => {
    if (element.matches('.kard')) {
      for (const part of element.children) growIn(part, '.6', 340, BOUNCY, 40 + i * 14, end);
    } else if (element.matches('.seg')) slideIn(element, '0 40%', 240, SOFT, 0, end);
    else slideIn(element, '60% 0', 280, SOFT, 20 + i * 12, end);
  });
}
/** What can be tapped is in its place from the start, only what is in it moves. Something with a button in it stays as it is. */
function rowsArrive(screen) {
  const from = `${screen.clientWidth * 0.6}px 0`,
    rows = '.line,.wish,.rq,.table li,.pics>*,.fine,.cap,.part-h,.pf-quip,.pf-facts>div';
  inView($$(rows, screen), screen, 16).forEach(([element], i) => {
    const row = (element.matches('li') && element.firstElementChild) || element,
      isPicture = element.parentNode.matches('.pics'),
      parts = isPicture || row.matches('button,.line,.ask') ? row.children : [row];
    for (const part of parts) {
      if (part.querySelector('button')) continue;
      if (isPicture) growIn(part, '.6', 340, SOFT, 30 + i * 11);
      else slideIn(part, from, 340, SOFT, 30 + i * 11);
    }
  });
}
