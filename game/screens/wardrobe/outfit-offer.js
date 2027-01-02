// What the page of an outfit says under it, and what its buttons do: wear it, or how to get it.
import { PACK_PRICE } from '../../rules/packs/prices.js';
import { PACK_LOOKS, pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { openSheet, sheetRow, closeSheet } from '../../ui/sheet.js';
import { shareCard } from '../../parts/card/share-card.js';
import { askToBuy } from '../../parts/card/wish-sheet.js';
import { pageInkOf } from './outfit-order.js';
import { wear } from './wear-outfit.js';

const explainStars = () =>
  openSheet(
    `<h2 class="ask2">Stars</h2><p>Every pack you open gives you a star. Stars get you the outfit or the card you want.</p>${sheetRow('ok', 'Got it', '', 'quiet')}`,
    { ok: closeSheet },
  );

function titleOf(id, isHers, isOn) {
  if (id === 'none') return isOn ? 'Wearing nothing' : 'No outfit';
  if (isOn) return 'Wearing it';
  return isHers ? 'You have it' : 'Trying it on';
}
function noteOf(outfit, isHers, isOn) {
  const price = cards.wish(outfit.id);
  if (outfit.id === 'none')
    return isOn ? 'Pepper as she is, on every screen.' : `She takes off “${pieceById(cards.wear).name}”.`;
  if (isOn) return 'On every screen, and on the board.';
  if (isHers) return 'Wear it, and the game changes color too.';
  if (outfit.by) return `${outfit.by} to get it.`;
  return cards.stars >= price
    ? `Yours for ${price} stars. You have ${cards.stars}.`
    : `Find it in ${PACK_LOOKS[outfit.pack].name}, or get it for ${price} stars. You have ${cards.stars}.`;
}
/** The big button. */
function mainAct(outfit, isHers, isOn) {
  const { id } = outfit,
    price = cards.wish(id),
    backHere = () => openScreen('wardrobe', id);
  if (isHers && !isOn) return [id === 'none' ? 'Take it off' : 'Wear it', () => wear(id), 'go'];
  if (isHers || outfit.by) return ['Go play', () => goHome(0), 'go'];
  if (cards.stars >= price) return [`Get it for ${price} stars`, () => askToBuy(id), 'go'];
  if (cards.free || cards.treats >= PACK_PRICE)
    return ['Open a pack', () => openScreen('packs', cards.can(outfit.pack) ? outfit.pack : null, backHere), 'go'];
  return ['Play for treats', () => goHome(0), 'go'];
}

/** The one beside it. */
function secondAct(isForSale, canComeOff) {
  if (canComeOff) return ['Take it off', () => wear('none')];
  return isForSale ? ['What stars do', explainStars] : ['Random', open => open.show(open.readAhead.randomId())];
}

/**
 * What to say about an outfit.
 * acts: the buttons, as [label, what it does, class, ahead]. What it does is given the open page (see outfit-page.js); ahead(button) gets the button ready.
 */
export function offerOf(id) {
  const outfit = pieceById(id),
    isHers = !!cards.own(id),
    isOn = cards.wear === id,
    share = isHers && id !== 'none' && shareCard(id),
    isForSale = !isHers && !outfit.by;
  return {
    outfit,
    isHers,
    ink: pageInkOf(outfit),
    title: titleOf(id, isHers, isOn),
    note: noteOf(outfit, isHers, isOn),
    acts: [
      mainAct(outfit, isHers, isOn),
      secondAct(isForSale, isOn && id !== 'none'),
      ...(share ? [['Share', () => share.send(), '', share.ahead]] : []),
    ],
  };
}
