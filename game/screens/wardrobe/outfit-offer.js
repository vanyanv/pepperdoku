// What the page of an outfit says under it, and what its buttons do: wear it, or how to get it.
import { PACK_PRICE } from '../../rules/packs/prices.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import * as ui from '../../ui/screens.js';
import { parcel, wish } from '../album/album.js';
import { pageInkOf } from './outfit-order.js';
import { wear } from './wear-outfit.js';

const { go, home } = ui;

const explainStars = () =>
  ui.sheet(
    `<h2 class="ask2">Stars</h2><p>Every pack you open gives you a star. Stars get you the outfit or the card you want.</p>${ui.row('ok', 'Got it', '', 'quiet')}`,
    { ok: ui.closeSheet },
  );

function titleOf(isHers, isOn) {
  if (isOn) return 'Wearing it';
  return isHers ? 'You have it' : 'Trying it on';
}
function noteOf(outfit, isHers, isOn) {
  const price = cards.wish(outfit.id);
  if (isOn) return 'On every screen, and on the board.';
  if (isHers) return 'Wear it, and the game changes color too.';
  if (outfit.by) return `${outfit.by} to get it.`;
  return cards.stars >= price
    ? `Yours for ${price} stars. You have ${cards.stars}.`
    : `Yours for ${price} stars, and you have ${cards.stars}. Every pack you open gives you stars.`;
}
/** The big button. */
function mainAct(outfit, isHers, isOn) {
  const { id } = outfit,
    price = cards.wish(id),
    backHere = () => go('wardrobe', id);
  if (isHers && !isOn) return ['Wear it', () => wear(id), 'go'];
  if (isHers || outfit.by) return ['Go play', () => home(0), 'go'];
  if (cards.stars >= price) return [`Get it for ${price} stars`, () => wish(id), 'go'];
  if (cards.free || cards.treats >= PACK_PRICE)
    return ['Open a pack', () => go('packs', cards.can(outfit.pack) ? outfit.pack : null, backHere), 'go'];
  return ['Play for treats', () => home(0), 'go'];
}

/**
 * What to say about an outfit.
 * acts: the buttons, as [label, what it does, class, ahead]. What it does is given the open page (see outfit-page.js); ahead(button) gets the button ready.
 */
export function offerOf(id) {
  const outfit = pieceById(id),
    isHers = !!cards.own(id),
    isOn = cards.wear === id,
    share = isHers && id !== 'none' && parcel(id),
    isForSale = !isHers && !outfit.by;
  return {
    outfit,
    isHers,
    ink: pageInkOf(outfit),
    title: titleOf(isHers, isOn),
    note: noteOf(outfit, isHers, isOn),
    acts: [
      mainAct(outfit, isHers, isOn),
      isForSale ? ['What stars do', explainStars] : ['Random', open => open.show(open.readAhead.randomId())],
      ...(share ? [['Share', () => share.send(), '', share.ahead]] : []),
    ],
  };
}
