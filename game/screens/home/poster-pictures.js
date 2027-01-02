// The pictures on the posters that are the player's own: what Pepper wears, their cards and outfits, and the three rows of the friends' list.
import { cardSmall, outfitPicture } from '../../art.js';
import { escapeHtml } from '../../lib/text.js';
import { formatNumber } from '../../lib/numbers.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { thisWeek } from '../../state/last-week.js';
import { $ } from '../../lib/dom.js';
import { inkColor } from '../../ui/app-element.js';
import { headAddress, outfitAddress, pepperInOutfit, outfitWorn } from '../../parts/pepper-pictures.js';
import { elementsOf, placeOf, tabs } from './poster-elements.js';
import { inkOfOutfit } from './posters.js';

/* ---------- what she wears ---------- */
/** Around the player's own Pepper on the Friends poster: [outfit, eyes across, eyes above the slab, width]. The player's is in front. */
const CROWD = [
  ['frostqueen', 74, 90, 104],
  ['pirate', 20, 92, 112],
  ['bee', 82, 40, 118],
  ['', 38, 30, 170],
];
/** On the first poster, in the crowd, on the 1v1 band, and the first poster's color. */
export function dressPosters() {
  const outfit = outfitWorn(),
    large = $('[data-worn]');
  if (large.dataset.worn === outfit) return;
  large.dataset.worn = outfit;
  large.innerHTML = pepperInOutfit(outfit);
  $('.crowd').innerHTML = CROWD.map(
    ([id, x, y, size]) =>
      `<img src="${outfitPicture(id || outfit)}" alt="" loading="lazy" style="--x:${x};--y:${y};--s:${size}">`,
  ).join('');
  $('.bd.duel .me').src = outfitPicture(outfit);
  $('.bd.duel .them').src = outfitPicture(outfit === 'pirate' ? 'bee' : 'pirate');
  elementsOf('level').poster.style.setProperty('--ink', inkColor(inkOfOutfit()));
  tabs[placeOf('level')].style.setProperty('--c', inkColor(inkOfOutfit()));
}

/* ---------- cards and outfits ---------- */
/** Two of the player's own cards: from the shelf, else the rarest, the newest first. */
function bestCards() {
  const isCard = piece => piece && !piece.outfit,
    newest = cards.newest
      .map(pieceById)
      .filter(isCard)
      .sort((a, b) => b.rung - a.rung),
    shelf = cards
      .fav()
      .map(pieceById)
      .filter(piece => isCard(piece) && cards.own(piece.id));
  return [...new Set([...shelf, ...newest])].slice(0, 2);
}
/** Her own outfits, the newest first; what she wears in front. */
function ownOutfits() {
  const own = cards.newest.map(pieceById).filter(piece => piece?.outfit),
    isWorn = piece => piece.id === cards.wear;
  return [...own.filter(isWorn), ...own.filter(piece => !isWorn(piece))];
}
/** A place without a card is a card face down. */
const cardHtml = (cls, card) =>
  `<span class="kard print ${cls}" aria-hidden="true"><img class="face" src="${cardSmall(card ? card.id : 'back')}" alt=""></span>`;
const headHtml = outfit =>
  `<i style="--c:${inkColor(outfit.ink)}"><img src="${outfitPicture(outfit.id, outfit.place ? 'w' : 'h')}" alt="" loading="lazy"></i>`;
/** A few heads, and how many more there are. */
function headsHtml(own) {
  // the only one is the large picture already, when she wears it
  if (own.length < (outfitWorn() === 'none' ? 1 : 2)) return '';
  const areMany = own.length > 5;
  return (
    own
      .slice(0, areMany ? 4 : 5)
      .map(headHtml)
      .join('') + (areMany ? `<i class="n">+${own.length - 4}</i>` : '')
  );
}
let shownPieces = '';
/** Written only when they change. */
export function showOwnPieces() {
  const [first, second] = bestCards(),
    own = ownOutfits(),
    now = [first?.id, second?.id, '|', ...own.map(outfit => outfit.id), cards.wear].join();
  if (now === shownPieces) return;
  shownPieces = now;
  $('[data-hand]').innerHTML =
    `<img class="w" src="${outfitPicture('wsnow')}" alt="" loading="lazy">${cardHtml('k1', first)}${cardHtml('k2', second)}`;
  $('[data-suit]').innerHTML = `<img src="${outfitAddress()}" alt="" loading="lazy">`;
  $('[data-heads]').innerHTML = headsHtml(own);
}

/* ---------- the friends' list ---------- */
function friendHtml(row) {
  const outfit = row.me ? outfitWorn() : pieceById(row.wear)?.outfit ? row.wear : 'none';
  return `<span class="tr ${row.me ? 'me' : ''}"><b>${formatNumber(row.rank)}</b><img src="${headAddress(outfit)}" alt=""><span>${row.me ? 'You' : escapeHtml(row.name)}</span><b>${formatNumber(row.points)}</b></span>`;
}
let shownFriends = '';
/** True when it changed, because the poster has to be laid out again then. */
export function showFriendRows() {
  const rows = (people.on() && thisWeek()?.near) || [],
    html = rows.map(friendHtml).join(''),
    { poster } = elementsOf('friends');
  if (html === shownFriends) return false;
  shownFriends = html;
  $('.trio').innerHTML = html;
  poster.classList.toggle('led', !!html);
  poster.style.setProperty('--rows', rows.length);
  return true;
}
