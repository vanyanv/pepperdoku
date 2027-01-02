// One card, or one outfit as a card: large, and what can be done with it. One that is missing says how to get it.
import { FINGER_CARDS } from '../../data/finger-cards.js';
import { largeEmptyPlace, rarityMarks, rarityName, whereFound } from '../../parts/card/card-face.js';
import { CARDS, OUTFITS, PRIZE_CARDS } from '../../parts/card/card-lists.js';
import { fitTitle } from '../../parts/card/card-title.js';
import { largeCard } from '../../parts/card/live-card.js';
import { fetchNextCard } from '../../parts/card/next-card.js';
import { shareCard } from '../../parts/card/share-card.js';
import { askToBuy } from '../../parts/card/wish-sheet.js';
import { PACK_LOOKS, isFamily, packsInWords, pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { moves } from '../../ui/motion-slot.js';
import { toast } from '../../ui/toast.js';
import { wipeAway } from '../../ui/show-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { loadForPlayer } from '../../ui/screen-loader.js';

const ON_SHELF = 3; // what friends see of a player's cards

/* ---------- from one to the next ---------- */
/** The one after this among those the player has, or before it with step -1. Null when it is the only one. */
function neighbor(pieces, piece, step = 1) {
  const owned = pieces.filter(other => cards.own(other.id));
  return owned.length < 2 ? null : owned[(owned.indexOf(piece) + step + owned.length) % owned.length].id;
}
/** This card is thrown off, and the other one comes in. */
function throwOff(step, showOther) {
  if (moves.on && moves.toss) moves.toss(currentScreen.querySelector('.deal .kard'), -step, showOther);
  else wipeAway('var(--k)', showOther);
}
/** What "Next" and a flick do. alone: what is said when there is no other */
const walk = (pieces, piece, back, alone) => step => {
  const other = neighbor(pieces, piece, step);
  if (!other) {
    toast(alone);
    return;
  }
  throwOff(step, () => openScreen('one', other, back));
};
/** Puts the living card on its screen. share: from shareCard. Its button is the last one */
function showLargeCard(screen, piece, pieces, { onFlick, share }) {
  const card = largeCard(piece.id, { onFlick });
  screen.querySelector('.deal').replaceChildren(card);
  if (!share) return;
  fetchNextCard(card, neighbor(pieces, piece));
  share.ahead(screen.querySelector('.acts button:last-child'));
}

const MISSING = '<span class="fit rword"><span>Missing</span></span>';
/** "★ Legendary, Classic." */
const aboutPiece = piece => `${rarityMarks(piece.rung)} ${rarityName(piece)}, ${whereFound(piece)}.`;
const howMany = count => (count > 1 ? ` You have ${count}: the extra ones became treats.` : '');
/** What a finger can do with it. */
const whatItDoes = ({ id }) => (FINGER_CARDS[id] ? ' ' + FINGER_CARDS[id].does : '');
const shareButton = share => ['Share', () => share.send()];

/* ---------- a card ---------- */
function putOnShelf(id, button) {
  if (cards.fav().includes(id)) {
    toast('She’s on your shelf.');
    return;
  }
  cards.setFav([id, ...cards.fav()].slice(0, ON_SHELF));
  feel('success', 1);
  toast('On your shelf. Friends see your three best.');
  button.textContent = 'On your shelf';
}
function ownedCard(card, back) {
  const all = [...CARDS, ...PRIZE_CARDS],
    step = walk(all, card, back, 'This is your only card so far.'),
    share = shareCard(card.id),
    isOnShelf = cards.fav().includes(card.id);
  return {
    ink: 'k',
    cls: `show t${card.kind}`,
    back,
    title: card.name,
    note: aboutPiece(card) + whatItDoes(card) + howMany(cards.own(card.id)),
    body: '<div class="deal"></div>',
    acts: [
      ['Next', () => step(1), 'go'],
      [isOnShelf ? 'On your shelf' : 'Put on shelf', button => putOnShelf(card.id, button)],
      shareButton(share),
    ],
    wire: screen => showLargeCard(screen, card, all, { onFlick: step, share }),
  };
}

function waysToGetCard(card, back) {
  if (card.pack < 0) return [['Go play', () => goHome(0), 'go']];
  const price = cards.wish(card.id),
    buy = () => askToBuy(card.id, back),
    openPacks = () => openScreen('packs', isFamily(card) ? null : card.pack, () => openScreen('one', card.id, back));
  if (cards.stars >= price)
    return [
      [`Get her for ${price} stars`, buy, 'go'],
      ['Find in packs', openPacks],
    ];
  return [
    ['Find in packs', openPacks, 'go'],
    [`${price} stars`, buy],
  ];
}
const missingCard = (card, back) => ({
  ink: 'k',
  cls: '',
  back,
  title: card.name,
  note:
    card.pack < 0
      ? `${card.by}, and she’s yours.`
      : `${aboutPiece(card)} Find her in a pack, or get her for ${cards.wish(card.id)} stars.`,
  body: `${MISSING}<div class="deal">${largeEmptyPlace(card)}</div>`,
  acts: waysToGetCard(card, back),
  wire: fitTitle,
});

/* ---------- an outfit ---------- */
function ownedOutfit(outfit, back) {
  const { id } = outfit,
    step = walk(OUTFITS, outfit, back, 'This is her only outfit so far.'),
    share = shareCard(id),
    isWorn = cards.wear === id,
    wear = () => loadForPlayer('wardrobe').then(wardrobe => wardrobe?.wear(id));
  return {
    ink: 'k',
    cls: `show t${outfit.r}`,
    back,
    title: outfit.name,
    note: aboutPiece(outfit) + (isWorn ? ' She’s wearing it.' : howMany(cards.own(id))),
    body: '<div class="deal"></div>',
    acts: [
      isWorn ? ['Her wardrobe', () => openScreen('wardrobe', id), 'go'] : ['Wear it', wear, 'go'],
      ['Next', () => step(1)],
      shareButton(share),
    ],
    wire: screen => showLargeCard(screen, outfit, OUTFITS, { onFlick: step, share }),
  };
}

function wayToGetOutfit(outfit, back) {
  if (outfit.pack < 0) return ['Go play', () => goHome(0), 'go'];
  const price = cards.wish(outfit.id);
  if (cards.stars >= price) return [`Get it for ${price} stars`, () => askToBuy(outfit.id, back), 'go'];
  return ['Find in packs', () => openScreen('packs', outfit.pack, () => openScreen('one', outfit.id, back)), 'go'];
}
/** It shows what it looks like all the same, on gray. */
function missingOutfit(outfit, back) {
  return {
    ink: 'ash',
    cls: '',
    back,
    title: outfit.name,
    note:
      outfit.pack < 0
        ? `${outfit.by} to get it.`
        : `${rarityMarks(outfit.rung)} Find it in ${packsInWords(PACK_LOOKS[outfit.pack])}, or get it for ${cards.wish(outfit.id)} stars.`,
    body: `${MISSING}<div class="deal"></div>`,
    acts: [wayToGetOutfit(outfit, back), ['Try it on', () => openScreen('wardrobe', outfit.id)]],
    wire: screen => showLargeCard(screen, outfit, OUTFITS, {}),
  };
}

/** back: where the corner leads. Without it, to the wardrobe for an outfit and to the album for a card */
VIEW.one = (id, back) => {
  const piece = pieceById(id),
    isOwned = !!piece && !!cards.own(id);
  if (!piece || (piece.pack < 0 && !isOwned && !cards.prizes)) {
    queueMicrotask(() => openScreen('album'));
    return null;
  }
  if (piece.outfit) return (isOwned ? ownedOutfit : missingOutfit)(piece, back || (() => openScreen('wardrobe', id)));
  return (isOwned ? ownedCard : missingCard)(piece, back || (() => openScreen('album', -1, !cards.own(id))));
};
