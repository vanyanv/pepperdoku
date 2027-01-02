// One card, or one outfit as a card: large, and what can be done with it. One that is missing says how to get it.
import { FINGER_CARDS } from '../../data/finger-cards.js';
import { ALBUM } from '../../data/numbered-places.js';
import { largeEmptyPlace, rarityMarks, rarityName, whereFound } from '../../parts/card/card-face.js';
import { CARDS, OUTFITS, PRIZE_CARDS } from '../../parts/card/card-lists.js';
import { fitTitle } from '../../parts/card/card-title.js';
import { shareCard } from '../../parts/card/share-card.js';
import { askToBuy } from '../../parts/card/wish-sheet.js';
import { PACK_LOOKS, isFamily, packsInWords, pieceById } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { onSwipe } from '../../ui/swipe.js';
import { makeRoomForNote } from '../../ui/text-fit.js';
import { toast } from '../../ui/toast.js';
import { currentScreen } from '../../ui/current-screen.js';
import { loadForPlayer } from '../../ui/screen-loader.js';
import { createWalk, showLargeCard } from './card-walk.js';
import { theirCard } from './their-card.js';

const ON_SHELF = 3, // what friends see of a player's cards
  LONG_TOAST = 4000; // ms

/** The ids of those the player has. */
const ownedOf = pieces => pieces.filter(piece => cards.own(piece.id)).map(piece => piece.id);

const MISSING = '<span class="fit rword"><span>Missing</span></span>';
/** "★ Legendary, Classic." */
const aboutPiece = piece => `${rarityMarks(piece.rung)} ${rarityName(piece)}, ${whereFound(piece)}.`;
const howMany = count => (count > 1 ? ` You have ${count}: the extra ones became treats.` : '');
/** What a finger can do with it. */
const whatItDoes = ({ id }) => (FINGER_CARDS[id] ? ' ' + FINGER_CARDS[id].does : '');
const shareButton = share => ['Share', () => share.send()];

/* ---------- a card ---------- */
const noteOfCard = card =>
  aboutPiece(card) +
  whatItDoes(card) +
  howMany(cards.own(card.id)) +
  (cards.fav().includes(card.id) ? ' On your shelf.' : '');
const shelfWords = id => (cards.fav().includes(id) ? 'Take off' : 'Put on shelf');
/** On the shelf, or off it again. The shelf holds three: a fourth takes the place of the one that is there longest. */
function changeShelf(card, button) {
  const shelf = cards.fav().slice(0, ON_SHELF),
    isThere = cards.fav().includes(card.id),
    now = isThere ? cards.fav().filter(id => id !== card.id) : [card.id, ...shelf],
    out = now[ON_SHELF];
  if (!cards.setFav(now.slice(0, ON_SHELF))) return;
  feel('success', 1);
  if (isThere) toast('Off your shelf.');
  else if (out) toast(`On your shelf. It holds three, so ${pieceById(out).name} came off.`, LONG_TOAST);
  else toast('On your shelf. Friends see it there.');
  button.textContent = shelfWords(card.id);
  currentScreen.querySelector('.slab i').innerHTML = noteOfCard(card);
  makeRoomForNote(currentScreen);
}
function ownedCard(card, { back, walk }) {
  const share = shareCard(card.id);
  return {
    ink: 'k',
    cls: `show t${card.kind}`,
    back,
    title: card.name,
    note: noteOfCard(card),
    body: '<div class="deal"></div>',
    acts: [...walk.buttons('go'), [shelfWords(card.id), button => changeShelf(card, button)], shareButton(share)],
    wire: screen => showLargeCard(screen, card, walk, share),
  };
}

function waysToGetCard(card, { back, again, list }) {
  if (card.pack < 0) return [['Go play', () => goHome(0), 'go']];
  const price = cards.wish(card.id),
    buy = () => askToBuy(card.id, back, list),
    openPacks = () => openScreen('packs', isFamily(card) ? null : card.pack, again);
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
const missingCard = (card, { back, walk, again, list }) => ({
  ink: 'k',
  cls: '',
  back,
  title: card.name,
  note:
    card.pack < 0
      ? `${card.by}, and she’s yours.`
      : `${aboutPiece(card)} Find her in a pack, or get her for ${cards.wish(card.id)} stars.`,
  body: `${MISSING}<div class="deal">${largeEmptyPlace(card)}</div>`,
  acts: [...waysToGetCard(card, { back, again, list }), ...walk.buttons()],
  wire: screen => {
    fitTitle(screen);
    if (walk.next) onSwipe(screen.querySelector('.deal'), walk.step);
  },
});

/* ---------- an outfit ---------- */
function ownedOutfit(outfit, { back, walk }) {
  const { id } = outfit,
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
      ...walk.buttons(),
      shareButton(share),
    ],
    wire: screen => showLargeCard(screen, outfit, walk, share),
  };
}

function wayToGetOutfit(outfit, { back, again }) {
  if (outfit.pack < 0) return ['Go play', () => goHome(0), 'go'];
  const price = cards.wish(outfit.id);
  if (cards.stars >= price) return [`Get it for ${price} stars`, () => askToBuy(outfit.id, back), 'go'];
  return ['Find in packs', () => openScreen('packs', outfit.pack, again), 'go'];
}
/** It shows what it looks like all the same, on gray. */
function missingOutfit(outfit, { back, walk, again }) {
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
    acts: [
      wayToGetOutfit(outfit, { back, again }),
      ['Try it on', () => openScreen('wardrobe', outfit.id)],
      ...walk.buttons(),
    ],
    wire: screen => showLargeCard(screen, outfit, walk),
  };
}

/**
 * back: where the corner leads. Without it, to the wardrobe for an outfit and to the album for a card.
 * list: the ids of the page it was opened from, in their order, for "Next". Without it, everything of its kind that the player has.
 * owner: whose it is, when it isn't the player's: { name }
 */
VIEW.one = (id, back, list, owner) => {
  const piece = pieceById(id),
    isOwned = !!piece && !!cards.own(id);
  if (!piece || (piece.pack < 0 && !isOwned && !cards.prizes && !owner)) {
    queueMicrotask(() => openScreen('album'));
    return null;
  }
  const { outfit } = piece,
    around = list || (isOwned ? ownedOf(outfit ? OUTFITS : [...CARDS, ...PRIZE_CARDS]) : []),
    open = other => openScreen('one', other, back, list, owner),
    alone = !list && (outfit ? 'This is her only outfit so far.' : 'This is your only card so far.'),
    walk = createWalk(id, around, { open, alone: isOwned && alone }),
    again = () => open(id);
  if (owner) return theirCard(piece, { name: owner.name, about: aboutPiece(piece), walk, back, again });
  if (isOwned) cards.look(id);
  const corner = back || (() => (outfit ? openScreen('wardrobe', id) : openScreen('album', ALBUM.asItWas, !isOwned))),
    way = { back: corner, walk, again, list };
  if (outfit) return (isOwned ? ownedOutfit : missingOutfit)(piece, way);
  return (isOwned ? ownedCard : missingCard)(piece, way);
};
