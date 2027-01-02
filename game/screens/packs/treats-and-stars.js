// Two pages: Treats, what playing pays, and Stars, what they buy.
import { E } from '../../state/game.js';
import { cards } from '../../state/collection/collection.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { PACK_PRICE } from '../../rules/packs/prices.js';
import { RUNG, RUNGS } from '../../rules/packs/rarity.js';
import {
  BIG_TREATS,
  DAILY_TREATS,
  HARD_TREATS,
  PERFECT_LEVELS_A_DAY,
  SEVENTH_DAILY_TREATS,
} from '../../rules/packs/treats.js';
import { missingOfRung } from '../../parts/card/wish-sheet.js';
import { rarityMarks } from '../../parts/card/card-face.js';
import { fitTitle } from '../../parts/card/card-title.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { onShow } from '../../ui/show-screen.js';
import { pepperInOutfit, pepperOnTop } from '../../parts/pepper-pictures.js';
import { goToCards } from './pack-shop-state.js';
import { nextLevel, packsForTreats } from './pack-words.js';
import { STAR_ICON } from './treats-counter.js';

const isOneOfThese = id => id === 'treats' || id === 'stars';
let cameFrom = '';
onShow((id, was) => {
  if (isOneOfThese(id) && !isOneOfThese(was)) cameFrom = was;
});
/** Back leads to the packs or the cards, if that is where the player was. */
const leave = () => (/^(packs|album)$/.test(cameFrom) ? openScreen(cameFrom) : goToCards());

/* ---------- treats ---------- */

const payRow = (treats, what, small, more = '') =>
  `<div class="pay"><b>${treats}</b><span>${what}<small>${small}</small>${more}</span></div>`;
/** How full today's bowl is. */
const bowl = (today, most) =>
  `<span class="bowl" role="img" aria-label="${today} of ${most} today"><i style="transform:scaleX(${Math.min(1, today / most)})"></i></span>`;

function payRows() {
  const { treats: today, most, toGo } = cards.day,
    isDailyDone = !!E.S.daily[E.dayKey()],
    { free } = cards;
  return [
    payRow(DAILY_TREATS, 'Daily puzzle', isDailyDone ? 'Done for today' : 'Today’s is waiting'),
    payRow(SEVENTH_DAILY_TREATS, 'Every 7th daily', `${7 - toGo} of 7. It’s fine to miss a day`),
    payRow(1, 'Any level', `2 for ${PERFECT_LEVELS_A_DAY} perfect ones a day`),
    payRow(HARD_TREATS, 'Hard level', `Big levels pay ${BIG_TREATS}`),
    payRow(
      '1 to 5',
      'Endless, Rush and more',
      today >= most ? 'That’s all for today' : `Up to ${most} a day`,
      bowl(today, most),
    ),
    payRow('1 to 15', 'A card you already have', 'It turns into treats'),
    free ? payRow(free, free > 1 ? 'Free packs' : 'Free pack', 'For any pack you like') : '',
  ].join('\n      ');
}

function enoughFor(packs) {
  if (!packs) return `${counted(PACK_PRICE - cards.treats, 'more treat', 'more treats')} buy a card pack.`;
  return `Enough for ${packs > 1 ? `${formatNumber(packs)} card packs` : 'one card pack'}.`;
}

VIEW.treats = () => {
  const packs = packsForTreats();
  return {
    ink: 'marigold',
    cls: 'sign',
    title: 'Treats',
    note: `${enoughFor(packs)} Levels pay however many you play.`,
    back: leave,
    body: `<div class="list plain"><div class="acchead" style="--c:${inkColor('marigold')}"><span class="fit"><span>${formatNumber(cards.treats)}</span></span>${pepperOnTop('party', 92, -44)}</div>
      ${payRows()}</div>`,
    acts: [
      packs || cards.free ? ['Open a pack', () => openScreen('packs'), 'go'] : [...nextLevel(), 'go'],
      ['What stars do', () => openScreen('stars')],
    ],
    wire: fitTitle,
  };
};

/* ---------- stars ---------- */

const withArticle = words => `${/^[aeiou]/.test(words) && !/^u[a-z]i/.test(words) ? 'an' : 'a'} ${words}`;

/** What is missing of one rung: { rung, name, missing, from, to }. from, to: the stars the cheapest and the dearest piece cost. */
function wishesOf(rung) {
  const missing = missingOfRung(rung), // the cheapest first
    priceOf = piece => (piece ? cards.wish(piece.id) : 0);
  return {
    rung,
    name: rung === RUNG.OUTFIT ? 'Outfits' : RUNGS[rung],
    missing: missing.length,
    from: priceOf(missing[0]),
    to: priceOf(missing.at(-1)),
  };
}

function wishRow({ rung, name, missing, from, to }) {
  const canChoose = missing && from <= cards.stars,
    price = missing ? `<b>${from}${to > from ? ` to ${to}` : ''}${STAR_ICON}</b>` : '';
  return `<button class="row wishrow ${canChoose ? '' : 'dim'}" data-r="${rung}">${rarityMarks(rung)}<span>${name}<small>${missing ? `${formatNumber(missing)} to find` : 'You have them all'}</small></span>${price}</button>`;
}

function starsNote(wishes) {
  const open = wishes.filter(wish => wish.missing);
  if (!open.length) return 'You have everything there is.';
  if (open.some(wish => wish.from <= cards.stars))
    return 'Every pack gives you a star. Pick any piece you are missing.';
  const [next] = open.sort((a, b) => a.from - b.from),
    piece = next.rung === RUNG.OUTFIT ? 'outfit' : `${next.name.toLowerCase()} card`;
  return `Every pack gives you a star. ${next.from - cards.stars} more for ${withArticle(piece)}.`;
}

VIEW.stars = () => {
  const wishes = RUNGS.map((_, rung) => wishesOf(rung));
  return {
    ink: 'violet',
    cls: 'sign',
    title: counted(cards.stars, 'star'),
    note: starsNote(wishes),
    back: leave,
    body: `<div class="list plain"><div class="acchead" style="--c:${inkColor('violet')}"><span class="fit"><span>Make a wish</span></span>${pepperInOutfit('icedragon')}</div>${wishes.map(wishRow).join('')}</div>`,
    acts: [
      ['Open a pack', () => openScreen('packs'), 'go'],
      ['What treats do', () => openScreen('treats')],
    ],
    wire: screen =>
      onEach(screen, '[data-r]', row => {
        feel('light', 1);
        openScreen('wishes', +row.dataset.r);
      }),
  };
};
