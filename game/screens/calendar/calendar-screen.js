// The daily calendar: every daily so far, also the ones that were missed.
import { POSTER } from '../../data/numbered-places.js';
import { blanksBeforeMonth, dayInWords, daysInMonth, formatClock, localDay } from '../../lib/dates.js';
import { formatNumber, counted } from '../../lib/numbers.js';
import { postcard } from '../../parts/share-picture.js';
import { FIRST_DAY } from '../../rules/calendar.js';
import { dayTime } from '../../rules/points.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen, goHome, nowShows } from '../../ui/open-screen.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { sevenNaps } from '../../ui/icons.js';
import { outfitWorn } from '../../parts/pepper-pictures.js';
import { titleStretches } from '../../ui/text-fit.js';
import { afterPaint } from '../../ui/after-paint.js';
import { currentScreen } from '../../ui/current-screen.js';
import { turnMonth } from './month-turn.js';

const monthOf = day => day.slice(0, 7);
/** month: 1 to 12, or beyond, which is another year. */
const dayOf = (year, month, day) => localDay(new Date(year, month - 1, day));

/** How many of the seven dailies are in. Right after the seventh the row stays full until the next day. */
function dailiesOfSeven() {
  const all = cards.dailies || 0;
  return all % 7 || (all && E.S.daily[E.dayKey()] ? 7 : 0);
}

/* ---------- the picture of a streak ---------- */
let streakCard = null; // { is, card }: made once for what it shows
function pictureOf(streak) {
  const by = people.on() && E.S.me.name ? `${E.S.me.name}, the daily` : 'The daily',
    is = streak + outfitWorn() + by;
  if (streakCard?.is !== is)
    streakCard = { is, card: postcard({ ink: 'cobalt', big: formatNumber(streak), title: 'Days in a row', by }) };
  return streakCard.card;
}

/* ---------- the squares ---------- */
const isHalfDone = day => E.isHalfDone(day === E.dayKey() ? 'd' : 'l', day);
/** What a screen reader says about a day after its name. */
function aboutDay(day, mend) {
  const found = E.S.daily[day];
  if (found) {
    const time = dayTime(day, found),
      added = time - found.ms;
    return `, found in ${formatClock(time)}${added > 0 ? `, ${formatClock(added)} of it for help, mistakes or time away` : ''}`;
  }
  if (E.S.late[day]) return ', found later';
  if (isHalfDone(day)) return ', half done';
  return day === mend?.day ? ', missed. Find her to mend your streak' : ', not played';
}
/** Her head is a background: two things a day and not four, so a slow phone styles the month in half the time. */
function square(day, today, mend) {
  const number = +day.slice(8);
  if (day > today || day < FIRST_DAY) return `<span class="f">${number}</span>`;
  const isToday = day === today,
    state = E.S.daily[day] ? 'y' : E.S.late[day] ? 'l' : isHalfDone(day) ? 'h' : '';
  return `<button data-day="${day}" class="${state} ${isToday ? 't' : ''} ${day === mend?.day ? 'm' : ''}" aria-label="${dayInWords(day)}${isToday ? ', today' : ''}${aboutDay(day, mend)}"><span>${number}</span></button>`;
}
const arrow = (step, label, line, isEnd) =>
  `<button data-go="${step}" ${isEnd ? 'aria-disabled="true"' : ''} aria-label="${label}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${line}" fill="none" stroke="currentColor" stroke-width="7"/></svg></button>`;
function body(month, today, mend) {
  const [year, number] = month.split('-').map(Number),
    length = daysInMonth(year, number),
    before = blanksBeforeMonth(year, number),
    after = (7 - ((before + length) % 7)) % 7,
    streak = E.streak(),
    weeks = `w${(before + length + after) / 7}`, // said where it is needed and not on the screen, or every day is styled again when it changes
    blanks = count => '<span class="f"></span>'.repeat(count),
    squares = Array.from({ length }, (_, i) => square(dayOf(year, number, i + 1), today, mend)).join('');
  const hint = mend
    ? `<button class="mendit" data-day="${mend.day}">Play ${dayInWords(mend.day, { month: 'short', day: 'numeric' })} to get ${mend.days} days in a row</button>`
    : '<p>Tap any day to play it</p>';
  return `<span class="fit ${weeks}"><span>${streak ? counted(streak, 'day') : 'Hello'}</span></span><div class="cal ${weeks}"><div class="turn">${arrow(-1, 'The month before', 'M21 4L9 16l12 12', month <= monthOf(FIRST_DAY))}${hint}${arrow(1, 'The next month', 'M11 4l12 12-12 12', month >= monthOf(today))}</div>${[...'MTWTFSS'].map(letter => `<i aria-hidden="true">${letter}</i>`).join('')}${blanks(before)}${squares}${blanks(after)}</div>`;
}

/* ---------- the page ---------- */
const canShare = () => E.streak() > 1 && !people.young();
function buttons(today) {
  const streak = E.streak(),
    play = E.S.daily[today] ? 'Play it again' : E.S.cur.d?.id === today ? 'Keep playing' : 'Play today’s',
    share = () =>
      pictureOf(streak).send(
        `${counted(streak, 'day')} in a row in PepperDoku. Come and find Pepper with me?`,
        'month',
      );
  return [
    [play, () => E.playDaily(), 'go'],
    people.api && ['Leaderboard', () => openScreen('table', 'day')],
    canShare() && ['Share', share],
  ].filter(Boolean);
}
function wire(screen, month, today) {
  nowShows('month', month);
  const calendar = screen.querySelector('.cal'),
    todaysSquare = calendar.querySelector('.t');
  if (canShare())
    screen.querySelector('.acts button:last-child').onpointerdown = () => {
      pictureOf(E.streak()).picture(); // drawn once a finger is on it
    };
  // on a small screen the month scrolls
  if (todaysSquare) calendar.scrollTop = todaysSquare.offsetTop + todaysSquare.offsetHeight - calendar.clientHeight;
  onEach(screen, '[data-day]', button => {
    const { day } = button.dataset;
    feel('light', 1);
    if (day === today) E.playDaily();
    else E.playLate(day);
  });
  onEach(screen, '[data-go]', button => {
    if (button.getAttribute('aria-disabled')) return;
    feel('selection', 1);
    const [year, number] = month.split('-').map(Number);
    showMonth(monthOf(dayOf(year, number + Number(button.dataset.go), 1)));
  });
}

let monthPlayed = ''; // of the old puzzle that was opened last, until the calendar has shown it
E.on('start', ({ mode, id }) => {
  monthPlayed = mode === 'l' ? monthOf(id) : '';
});

/** month: like 2026-12, or nothing for this one. After an old puzzle that is the month of that puzzle. */
VIEW.month = month => {
  const today = E.dayKey(),
    shown = month || monthPlayed || monthOf(today),
    year = shown.slice(0, 4),
    inRow = dailiesOfSeven();
  monthPlayed = '';
  return {
    ink: 'cobalt',
    title: `${dayInWords(shown + '-01', { month: 'long' })}${year === today.slice(0, 4) ? '' : ` ${year}`}`,
    cls: 'month',
    start: () => goHome(POSTER.daily),
    note: `${sevenNaps(inRow)}<span>${inRow === 7 ? 'All 7 done: 60 treats' : `${7 - inRow} more days for 60 treats`}</span>`,
    body: body(shown, today, E.mend()),
    acts: buttons(today),
    wire: screen => wire(screen, shown, today),
  };
};

/** Another month on the screen that is open. Only what differs is touched, see month-turn.js. */
function showMonth(month) {
  const screen = $('#month'),
    view = VIEW.month(month),
    title = screen.querySelector('.slab b'),
    stretch = titleStretches(title, [view.title])[0],
    next = document.createElement('div');
  next.innerHTML = view.body;
  for (const part of ['.fit', '.cal']) {
    const e = screen.querySelector('.in>' + part),
      cls = next.querySelector(':scope>' + part).className;
    if (e.className !== cls) e.className = cls;
  }
  turnMonth(screen.querySelector('.cal'), next.querySelector('.cal'));
  title.textContent = view.title;
  if (stretch) title.style.fontStretch = stretch;
  view.wire(screen);
  afterPaint(() => {
    if (currentScreen === screen && !screen.contains(document.activeElement)) title.focus({ preventScroll: true });
  });
}
