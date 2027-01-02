// The five cards that were in a pack. shop.haul has them.
import { ALBUM } from '../../data/numbered-places.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { early } from '../../state/first-steps.js';
import { counted } from '../../lib/numbers.js';
import { RUNG } from '../../rules/packs/rarity.js';
import { LIST, PACK_LOOKS, pieceById } from '../../rules/piece-catalog.js';
import { audio } from '../../sound/game-sounds.js';
import { wakeInPlace } from '../../parts/card/live-card.js';
import { cardFace, rarityName, cardClass } from '../../parts/card/card-face.js';
import { shareCard, sharePack } from '../../parts/card/share-card.js';
import { fitTitle } from '../../parts/card/card-title.js';
import { FISH } from '../../ui/icons.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { loadModule, loadForPlayer } from '../../ui/screen-loader.js';
import { openPack } from './open-pack.js';
import { goToCards, shop } from './pack-shop-state.js';
import { nextLevel } from './pack-words.js';

/** Until so many levels are solved, the page explains where the cards are. Until so many more, it only offers the next level and the cards. */
const KNOWS_CARDS = 4,
  KNOWS_PACKS = 8;
/** An account is offered with somebody's very first pack, before so many levels. */
const OFFER_ACCOUNT_BEFORE = 3;

/* ---------- what was in it ---------- */

/** Everything the page says about the five. */
function summary({ pack, got }) {
  const { have, all } = cards.set(pack),
    fresh = got.filter(({ fresh }) => fresh).map(({ id }) => pieceById(id));
  return {
    have,
    all,
    fresh,
    best: fresh.findLast(piece => piece.rung > RUNG.REGULAR),
    isComplete: have === all && fresh.some(piece => piece.pack === pack && !piece.outfit),
    isGolden: got.every(({ id }) => pieceById(id).rung >= RUNG.FULL_ART),
  };
}
function titleFor({ have, all, fresh, isComplete, isGolden }) {
  if (isComplete) return 'Set complete';
  if (isGolden) return 'A golden pack';
  return early(KNOWS_CARDS) ? `${fresh.length} new cards` : `${have} of ${all} cards`;
}
function noteForHaul({ pack, stars, back }, { have, all, fresh, isComplete }) {
  const { name } = PACK_LOOKS[pack];
  if (early(KNOWS_CARDS)) return `You have ${have} of the ${all} ${name} cards. Find them under Cards.`;
  const cheapest = Math.min(...LIST.filter(({ id }) => !cards.own(id)).map(({ id }) => cards.wish(id))),
    news = fresh.length ? `${name}: ${fresh.length} new.` : 'Nothing new.';
  return [
    isComplete ? `All ${all} of ${name} are yours.` : news,
    `+${counted(stars, 'star')}${back ? `, +${counted(back, 'treat')} for cards you had` : ''}.`,
    `You have ${counted(cards.stars, 'star')}${cards.stars >= cheapest ? ', enough to pick something' : ''}.`,
    ...(cards.why(pack) === 'free' ? [`${counted(cards.free, 'free pack')} left.`] : []),
  ].join(' ');
}
function cardHtml({ id, fresh, back }, i) {
  const piece = pieceById(id),
    label = `${piece.name}, ${rarityName(piece)}${fresh ? ', new' : `, ${counted(back, 'treat')} back`}`;
  return `<button class="kard print ${cardClass(piece)}" style="--i:${i}" aria-label="${label}">${cardFace(piece)}<span class="new ${fresh ? '' : 'back2'}">${fresh ? 'New' : `${FISH}+${back}`}</span></button>`;
}
function bodyHtml(got, { isComplete, isGolden }) {
  const word = isComplete ? 'All yours' : isGolden ? 'Golden!' : 'Yours';
  return `<span class="fit rword"><span>${word}</span></span><div class="haul${got.length > 5 ? ' six' : ''}">${got.map(cardHtml).join('')}</div>`;
}

/* ---------- how it goes on ---------- */

/** Where the X leads. */
const leave = () => (shop.next?.back ? shop.next.back() : goToCards());

/** What the player can send to a friend: the whole pack, or the best of what is new. */
function parcelFor(pack, { fresh, isComplete }) {
  if (isComplete) return sharePack(pack);
  const top = fresh.reduce((best, piece) => (!best || piece.rung >= best.rung ? piece : best), null);
  return top && shareCard(top.id, true);
}
/** The next level first. Three at most, and "My cards" is always one of them. Share makes room for another pack: it is on the page of each card. */
function buttonsFor({ pack, stars }, sending, isComplete) {
  const main = [...(shop.next?.main || nextLevel()), 'go'],
    myCards = ['My cards', () => openScreen('album', ALBUM.newest)],
    share = sending && ['Share', () => sending.send()];
  if (early(KNOWS_PACKS)) return [main, myCards];
  const isFirstPack = E.S.lvl < OFFER_ACCOUNT_BEFORE && cards.stars <= stars;
  if (people.api && !people.on() && !people.young?.() && isFirstPack) {
    const join = async () => (await loadForPlayer('signin'))?.join(leave, () => openScreen('haul'));
    return [['Keep them safe', join, 'go'], myCards, ...(share ? [share] : [])];
  }
  const can = cards.can(pack);
  if (!can || isComplete) return [main, myCards, share || ['All packs', () => openScreen('packs')]];
  return [main, [can === 'free' ? 'Next free one' : 'Open another', () => openPack(pack)], myCards];
}

/* ---------- the view ---------- */

/** Which card comes to life, by piece.r: the rarest, and an outfit before any card. */
const LIVELY = [2, 3, 4, 5, 6, 7, 5, 0];
const livelyOf = piece => (piece.r > 7 ? piece.r + 1 : LIVELY[piece.r]);
/** One card comes to life once all of them lie still. */
function wakeOne(screen, got) {
  let chosen = -1;
  const pieces = got.map(({ id }) => pieceById(id));
  pieces.forEach((piece, i) => {
    if (piece.r > 1 && (chosen < 0 || livelyOf(piece) >= livelyOf(pieces[chosen]))) chosen = i;
  });
  if (chosen < 0) return;
  setTimeout(() => {
    const card = screen.querySelectorAll('.haul .kard')[chosen];
    if (card && currentScreen === screen && shop.haul?.got === got) wakeInPlace(card, pieces[chosen]);
  }, 600);
}
/** Once for each pack, also when the player comes back to the page. */
function celebrate(haul) {
  if (haul.isCelebrated) return;
  haul.isCelebrated = true;
  setTimeout(() => {
    audio.play('unlock');
    feel('success');
  }, 500);
}

let signIn = null; // sign-in-steps.js, once it is there
VIEW.haul = () => {
  const { haul } = shop,
    { pack, got } = haul,
    about = summary(haul),
    { best, isComplete } = about,
    sending = parcelFor(pack, about);
  loadModule('signin')
    .then(steps => {
      signIn = steps;
    })
    .catch(() => {});
  return {
    ink: PACK_LOOKS[pack].ink,
    title: titleFor(about),
    note: noteForHaul(haul, about),
    back() {
      const isAsking = best && signIn?.guardCard(best.id, leave);
      if (!isAsking) leave();
    },
    body: bodyHtml(got, about),
    acts: buttonsFor(haul, sending, about.isComplete),
    wire(screen) {
      onEach(screen, '.haul .kard', (_, i) =>
        openScreen(
          'one',
          got[i].id,
          () => openScreen('haul'),
          got.map(({ id }) => id),
        ),
      );
      fitTitle(screen);
      wakeOne(screen, got);
      const last = screen.querySelector('.acts button:last-child');
      if (last.textContent === 'Share') sending.ahead(last);
      if (isComplete) celebrate(haul);
    },
  };
};
