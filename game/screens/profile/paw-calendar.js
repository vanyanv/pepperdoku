// Days as paws. A big paw: perfect. A small one: found. Stripes: a missed day that was found later.
import { dayInWords } from '../../lib/dates.js';
import { FIRST_DAY } from '../../rules/calendar.js';
import { E } from '../../state/game.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { PAW } from '../../ui/icons.js';

/** How a day went: its class in the css, and the word for it. */
function stateOf(day, today) {
  const daily = E.S.daily[day];
  if (daily) return daily.stars > 2 ? ['p', 'perfect'] : ['f', 'found'];
  if (E.S.late[day]) return ['s', 'found later'];
  if (day === today) return ['', 'not yet'];
  return day > today ? ['n', 'to come'] : ['x', 'missed'];
}
function pawOf(day, today) {
  const [cls, word] = stateOf(day, today),
    isFound = ['p', 'f', 's'].includes(cls),
    plain = day === today ? 'Now' : Number(day.slice(8)),
    classes = `${cls}${day === today ? ' t' : ''}`,
    label = `aria-label="${dayInWords(day)}, ${word}"`;
  if (!isFound && day <= today && day >= FIRST_DAY)
    return `<i class="${classes}"><button data-day="${day}" ${label}>${plain}</button></i>`;
  return `<i class="${classes}" role="img" ${label}>${isFound ? PAW : plain}</i>`;
}
const WEEKDAYS = [...'MTWTFSS'].map(letter => `<span aria-hidden="true">${letter}</span>`).join('');
const KEY = `<div class="pf-key" aria-hidden="true"><span><i class="p">${PAW}</i>Perfect</span><span><i class="f">${PAW}</i>Found</span><span><i class="s">${PAW}</i>Found later</span><span><i class="x"></i>Missed</span></div>`;

/** days: from a Monday on, '' for a place that stays empty. */
export const pawCalendar = (days, today) =>
  `<div class="pf-paws">${WEEKDAYS}${days.map(day => (day ? pawOf(day, today) : '<span></span>')).join('')}</div>${KEY}`;

/** A day that wasn't found yet opens its puzzle, as in the calendar. */
export const wirePaws = page =>
  onEach(page, '.pf-paws [data-day]', button => {
    const { day } = button.dataset;
    feel('light', 1);
    if (day === E.dayKey()) E.playDaily();
    else E.playLate(day);
  });
