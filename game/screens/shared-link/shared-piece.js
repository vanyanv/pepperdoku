// A shared card or outfit: what it is, and how to get one.
import { INK_BY_LOOK, rarityName } from '../../parts/card/card-face.js';
import { PACK_LOOKS, packTitle } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { firstLevelButton, isNewcomer } from './newcomer.js';

/** The button for what to do next. */
const mainButton = ([words, action]) => [words, action, 'go'];

/** state: { isOwned, isPrize, isKnown }. isKnown: the player may know how it is won */
function buttonsFor(piece, { isOwned, isPrize, isKnown }, again) {
  const findIt = ['Find it in packs', () => openScreen('packs', piece.pack, again)],
    playForIt = ['Go play', () => goHome(0)],
    openCard = () => openScreen('one', piece.id, again);
  if (isNewcomer()) return [firstLevelButton()];
  if (!isKnown) return [mainButton(playForIt)];
  if (piece.outfit) {
    const tryOn = mainButton(['Try it on', () => openScreen('wardrobe', piece.id)]);
    if (isOwned) return [tryOn, ['My card', openCard]];
    return isPrize ? [tryOn] : [tryOn, findIt];
  }
  if (isOwned) return [mainButton(['See it in my cards', openCard])];
  return [mainButton(isPrize ? playForIt : findIt)];
}
function wordsFor(piece, { isOwned, isPrize, isKnown }) {
  const where = isPrize ? 'won by playing' : packTitle(PACK_LOOKS[piece.pack]),
    what = `${rarityName(piece)}, ${where}.`,
    it = piece.outfit ? 'it' : 'her';
  if (isNewcomer()) return `${what} Pepper hides on every board. Find her, and playing brings you cards like this.`;
  if (isOwned) return `${what} You have ${it} too.`;
  if (isPrize && isKnown) return `${what} ${piece.by}, and ${piece.outfit ? 'it’s' : 'she’s'} yours.`;
  return `${what} You don’t have ${it} yet.`;
}
/** What the screen shows of a card or an outfit: { ink, title, word, note, acts }. again(): comes back to this screen */
export function describePiece(piece, again) {
  const isOwned = cards.own(piece.id),
    isPrize = piece.pack < 0,
    state = { isOwned, isPrize, isKnown: isOwned || !isPrize || cards.prizes };
  return {
    ink: INK_BY_LOOK[piece.r],
    title: piece.name,
    word: isOwned ? 'Yours too' : 'Look!',
    note: wordsFor(piece, state),
    acts: buttonsFor(piece, state, again),
  };
}

/** One of Pepper's family: nobody hears which one. */
export function describeFamily() {
  const where = isNewcomer()
    ? 'Pepper hides on every board. Find her, and playing brings you cards.'
    : 'They hide in every pack.';
  return {
    ink: 'pink',
    title: 'A family card',
    word: 'Family!',
    note: `Somebody found one of Pepper’s family, the rarest cards there are. ${where}`,
    acts: [isNewcomer() ? firstLevelButton() : ['Open a pack', () => openScreen('packs'), 'go']],
  };
}
