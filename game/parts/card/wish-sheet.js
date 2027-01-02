// Stars buy any piece that is missing: the question before it, and what comes after.
import { counted } from '../../lib/numbers.js';
import { LIST, PACK_LOOKS, pieceById } from '../../rules/piece-catalog.js';
import { audio } from '../../sound/game-sounds.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';

const LONG_TOAST = 4000; // ms

/** What is missing of one rung, the cheapest first: what stars can get. */
export const missingOfRung = rung =>
  LIST.filter(piece => piece.rung === rung && !cards.own(piece.id)).sort((a, b) => cards.wish(a.id) - cards.wish(b.id));

function showWhatCame(piece, back, list) {
  feel('success', 1);
  if (piece.outfit) {
    openScreen('wardrobe', piece.id, 'now');
    return;
  }
  openScreen('one', piece.id, back, list);
  const { have, all } = cards.set(piece.pack);
  if (!have || have !== all) return;
  audio.play('unlock');
  toast(`Set complete! All ${all} of ${PACK_LOOKS[piece.pack].name} are yours.`, LONG_TOAST);
}

/** Asks, takes the stars, and shows what came. back: where the piece's own page leads. list: what "Next" goes through there */
export function askToBuy(id, back, list) {
  const piece = pieceById(id),
    price = cards.wish(id),
    have = cards.stars;
  if (have < price) {
    toast(`You have ${counted(have, 'star')}. ${price - have} to go.`);
    return;
  }
  let isBusy = false;
  async function buy() {
    if (isBusy) return;
    isBusy = true;
    closeSheet();
    let bought;
    try {
      bought = await cards.buy(id);
    } catch (error) {
      toast(people.why(error), LONG_TOAST);
      return;
    }
    if (bought) showWhatCame(piece, back, list);
  }
  openSheet(
    `<h2 class="ask2">${piece.name}?</h2><p>That takes ${price} of your ${have} stars.</p>${sheetRow('n', 'Not yet')}${sheetRow('y', piece.outfit ? 'Yes, this one' : 'Yes, her', '', 'go')}`,
    { n: closeSheet, y: buy },
  );
}
