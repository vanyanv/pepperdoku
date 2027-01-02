// Days as paws. A big paw: perfect. A small one: found. Stripes: a missed day that was found later.
import { dayInWords } from '../../lib/dates.js';
import { E } from '../../state/game.js';
import { PAW } from '../../ui/screens.js';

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
    plain = day === today ? 'Now' : Number(day.slice(8));
  return `<i class="${cls}${day === today ? ' t' : ''}" role="img" aria-label="${dayInWords(day)}, ${word}">${isFound ? PAW : plain}</i>`;
}
const WEEKDAYS = [...'MTWTFSS'].map(letter => `<span aria-hidden="true">${letter}</span>`).join('');
const KEY = `<div class="pf-key" aria-hidden="true"><span><i class="p">${PAW}</i>Perfect</span><span><i class="f">${PAW}</i>Found</span><span><i class="s">${PAW}</i>Found later</span><span><i class="x"></i>Missed</span></div>`;

/** days: from a Monday on, '' for a place that stays empty. */
export const pawCalendar = (days, today) =>
  `<div class="pf-paws">${WEEKDAYS}${days.map(day => (day ? pawOf(day, today) : '<span></span>')).join('')}</div>${KEY}`;
