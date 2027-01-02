// The parts of your own page: your title, your last weeks, your records and her shelf. Each gives HTML.
import { DAY_MS, dayInWords, utcDay, formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { ALBUM_PAGES, PACK_LOOKS } from '../../rules/piece-catalog.js';
import { inkColor } from '../../ui/app-element.js';
import { PAW } from '../../ui/icons.js';
import { TITLES, nextTitle } from '../../rules/ranks.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import {
  DAYS_INK,
  ONLY_YOU,
  PERFECT_MEANS,
  bar,
  cardFan,
  favoriteCards,
  notYet,
  onward,
  section,
} from './page-pieces.js';
import { pawCalendar } from './paw-calendar.js';
import { bedOf, longestPerfectRun, proudestSize, quickestBySize, quickestDaily } from './play-records.js';

const WEEKS = 4,
  NAP_MINUTES = 78; // about as long as a cat's nap

function titleSteps(reached) {
  const stateOf = step => (step < reached ? 'was' : step === reached ? 'is' : '');
  return `<div class="pf-steps" aria-hidden="true">${TITLES.map((title, step) => `<i class="${stateOf(step)}">${step <= reached ? PAW : title.at}</i>`).join('')}</div>`;
}
export function titleSection(player) {
  const next = nextTitle(player.perfect),
    way = next
      ? `<p class="pf-big">${counted(next.at - player.perfect, 'more perfect board')} to go</p>${bar(player.perfect, next.at, 'leaf')}`
      : '<p class="pf-big">Pepper is saving you the warm spot.</p>';
  return section(
    'paper',
    next ? `Next: ${next.name}` : 'The top title',
    `${titleSteps(player.title)}${way}<p class="pf-p roomy">${PERFECT_MEANS}</p>`,
    `${player.title + 1} of ${TITLES.length}`,
  );
}

/** Whole weeks from a Monday on, the last one with today in it. */
function lastWeeks(today) {
  const now = Date.parse(today),
    daysSinceMonday = (new Date(now).getUTCDay() + 6) % 7,
    start = now - (daysSinceMonday + (WEEKS - 1) * 7) * DAY_MS;
  return Array.from({ length: WEEKS * 7 }, (_, i) => utcDay(start + i * DAY_MS));
}
export function weeksSection(player) {
  const today = E.dayKey(),
    best = player.streak > 1 ? `Your best is ${formatNumber(player.streak)}. ` : '',
    todays = E.S.daily[today] ? 'Today’s puzzle is solved. A new one comes tomorrow.' : 'Today’s puzzle is waiting.';
  return section(
    DAYS_INK,
    player.now ? `${counted(player.now, 'day')} in a row` : 'Your last weeks',
    `${pawCalendar(lastWeeks(today), today)}<p class="pf-p">${best}${todays}</p>${onward('paws', 'See the whole month')}`,
    ONLY_YOU,
    'weeks',
  );
}

/** Which levels a run of perfect ones was. */
export const levelsOf = run =>
  run.count > 1 ? `Levels ${formatNumber(run.from)} to ${formatNumber(run.to)}` : `Level ${formatNumber(run.to)}`;

const recordTile = (value, title, text, ink) =>
  `<div class="${value ? '' : 'no'}" style="--c:${inkColor(ink)}"><b>${value || '–'}</b><strong>${title}</strong><span>${text}</span></div>`;
export function recordsSection() {
  const run = longestPerfectRun(),
    quickest = quickestBySize(),
    size = proudestSize(quickest),
    daily = quickestDaily(),
    rush = E.S.rush.best,
    tiles = [
      recordTile(
        run.count && formatNumber(run.count),
        'perfect in a row',
        run.count ? levelsOf(run) : 'Find her without help',
        'marigold',
      ),
      recordTile(rush && formatNumber(rush), 'boards in one Rush', rush ? 'Your best run' : 'Not tried yet', 'paper'),
      recordTile(
        size && formatClock(quickest[size]),
        `fastest ${size || 8} by ${size || 8}`,
        size ? bedOf(size) : 'Not found yet',
        'paper',
      ),
      recordTile(
        daily && formatClock(daily.ms),
        'fastest Daily',
        daily ? dayInWords(daily.day) : 'One new one a day',
        'sky',
      ),
    ];
  return section(
    'pink',
    'Your records',
    `<div class="pf-tiles">${tiles.join('')}</div><div class="pf-two">${onward('records', 'Every record')}${onward('stats', 'How you find her')}</div>`,
    ONLY_YOU,
  );
}

const shelfButton = (key, title, { have, all }, ink) =>
  `<button class="pf-have" data-k="${key}"><span><strong>${title}</strong><span><b>${formatNumber(have)}</b> of ${formatNumber(all)}</span></span>${bar(have, all, ink)}</button>`;
/** The set that was begun and has the fewest cards missing. */
const closestSet = () =>
  ALBUM_PAGES.map(pack => ({ name: PACK_LOOKS[pack].name, ...cards.set(pack) }))
    .filter(set => set.have && set.have < set.all)
    .sort((a, b) => a.all - a.have - (b.all - b.have))[0];
export function shelfSection(player) {
  const favorites = favoriteCards(player),
    closest = closestSet(),
    top = favorites.length
      ? cardFan(favorites)
      : player.cards
        ? notYet('shelf', 'Three cards for your shelf', 'Tap a card, then Put on shelf.')
        : notYet('album', 'Three cards for your shelf', 'Puzzles pay treats, and treats buy packs.');
  return section(
    'paper',
    'Her shelf',
    `${top}${shelfButton('album', 'Cards', cards.set(), 'pink')}${shelfButton('wardrobe', 'Outfits', cards.outfits, 'leaf')}${closest ? `<p class="pf-p">Closest set: ${closest.name}, ${counted(closest.all - closest.have, 'card')} to go.</p>` : ''}`,
  );
}

/** What Pepper says about all the times she was found. */
export function napsInWords(naps) {
  const hours = (naps * NAP_MINUTES) / 60,
    sleep = hours < 36 ? counted(Math.max(1, Math.round(hours)), 'hour') : counted(Math.round(hours / 24), 'day');
  return `You woke me from ${counted(naps, 'nap')}. That’s about ${sleep} of sleep you owe me.`;
}
