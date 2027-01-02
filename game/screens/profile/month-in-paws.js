// The dailies of a month, as paws and as numbers.
import { blanksBeforeMonth, dayInWords, daysInMonth, utcDay, formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { dayTime } from '../../rules/points.js';
import { longest } from '../../rules/ranks.js';
import { E } from '../../state/game.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { wireTabPanels, tabPanels } from '../../ui/tabs.js';
import { DAYS_INK, NEXT, line, section } from './page-pieces.js';
import { pawCalendar, wirePaws } from './paw-calendar.js';
import { quickestDaily } from './play-records.js';

const nameOf = month => dayInWords(month + '-01', { month: 'long' });
/** The month so many months later. month: 2026-12. */
function monthLater(month, by) {
  const [year, number] = month.split('-').map(Number);
  return utcDay(Date.UTC(year, number - 1 + by, 1)).slice(0, 7);
}
function daysOf(month) {
  const [year, number] = month.split('-').map(Number);
  return Array.from({ length: daysInMonth(year, number) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

function calendarTab(month, today) {
  const [year, number] = month.split('-').map(Number),
    firstMonth = [...Object.keys(E.S.daily), ...Object.keys(E.S.late), today].sort()[0].slice(0, 7),
    isThisYear = year === Number(today.slice(0, 4)),
    blanks = Array(blanksBeforeMonth(year, number)).fill(''),
    turn = (by, isEnd) => {
      const other = monthLater(month, by);
      return `<button data-m="${other}" ${isEnd ? 'aria-disabled="true"' : ''}>${by < 0 ? NEXT : ''}<span>${nameOf(other)}</span>${by > 0 ? NEXT : ''}</button>`;
    };
  return section(
    DAYS_INK,
    `${nameOf(month)}${isThisYear ? '' : ` ${year}`}`,
    `${pawCalendar([...blanks, ...daysOf(month)], today)}<div class="pf-turn">${turn(-1, month <= firstMonth)}${turn(1, month >= today.slice(0, 7))}</div>`,
    '',
    'cal',
  );
}
function numbersTab(month) {
  const { daily, late } = E.S,
    found = daysOf(month).filter(day => daily[day]),
    foundLater = daysOf(month).filter(day => !daily[day] && late[day]).length,
    perfect = found.filter(day => daily[day].stars > 2).length,
    times = found
      .map(day => dayTime(day, daily[day]))
      .filter(Number.isFinite)
      .sort((a, b) => a - b),
    quickest = quickestDaily(found.map(day => [day, daily[day]])),
    timeLines = quickest
      ? line('Fastest', formatClock(quickest.ms), dayInWords(quickest.day)) +
        line('Your usual time', formatClock(times[times.length >> 1]), 'The middle one of all your times')
      : '';
  return section(
    'sky',
    nameOf(month),
    line(
      'Daily puzzles',
      formatNumber(found.length + foundLater),
      found.length ? `${formatNumber(perfect)} of them perfect` : '',
    ) + timeLines,
  );
}

/** The view for go('paws', '2026-12'). Without a month it is this one. */
export function monthInPaws(wanted = null, back = () => openScreen('who')) {
  const today = E.dayKey(),
    month = wanted || today.slice(0, 7),
    streak = E.streak(),
    best = Math.max(longest(Object.keys(E.S.daily)), streak);
  return {
    ink: DAYS_INK,
    cls: 'pf',
    title: streak ? `${counted(streak, 'day')} in a row` : nameOf(month),
    back,
    note: `${best > 1 ? `Your best is ${formatNumber(best)}. ` : ''}You can save one missed day a week.`,
    body: tabPanels('month', [
      ['Calendar', DAYS_INK, calendarTab(month, today)],
      ['Numbers', 'sky', numbersTab(month)],
    ]),
    acts: [
      [E.S.daily[today] ? 'Play it again' : 'Play today’s', () => E.playDaily(), 'go'],
      ['Missed days', () => openScreen('month', month)],
    ],
    wire: page => {
      wireTabPanels(page);
      wirePaws(page);
      onEach(page, '[data-m]', button => {
        if (button.getAttribute('aria-disabled')) return;
        feel('selection', 1);
        openScreen('paws', button.dataset.m, back);
      });
    },
  };
}
