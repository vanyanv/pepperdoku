// Pepper asks a player without an account to sign up: once about levels (when, is in parts/join.js), and when a pack held something rare.
import { dayInWords } from '../../lib/dates.js';
import { formatNumber, plural } from '../../lib/numbers.js';
import { pieceById } from '../../rules/piece-catalog.js';
import { presentForJoining } from '../../rules/packs/prices.js';
import { cards } from '../../state/collection/collection.js';
import { early } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { formStep } from '../../parts/form-step.js';
import { canJoin, hasAskedToday, join } from '../../parts/join.js';
import { VIEW, openScreen, goHome, setBack, toPageBefore } from '../../ui/open-screen.js';
import { pepperInPose, pepperInOutfit } from '../../parts/pepper-pictures.js';
import { loadModule } from '../../ui/screen-loader.js';

const CARD_ASKS_MOST = 3; // one a day at most, and then never again

/** Asks about a card or outfit worth keeping: rare or better. True when she does. next: runs once the player is done with her, signed in or not. */
export function guardCard(id, next) {
  const piece = pieceById(id),
    asks = E.S.join;
  if (!piece || piece.r < 1 || !canJoin() || hasAskedToday() || early(8) || asks.rare >= CARD_ASKS_MOST) return false;
  asks.rare++;
  asks.day = E.dayKey();
  E.saveNow();
  openScreen('guard', piece, next);
  return true;
}

/** Level, days in a row and cards, as far as there is something to show. */
function whatYouHaveHtml() {
  const streak = E.streak(),
    facts = [
      [E.S.lvl + 1, 'your level'],
      streak > 1 && [streak, 'day streak'],
      cards.found > 0 && [cards.found, plural(cards.found, 'card')],
    ].filter(Boolean);
  return `<dl class="keep">${facts.map(([number, name]) => `<div><dt>${name}</dt><dd>${formatNumber(number)}</dd></div>`).join('')}</dl>`;
}
/** Puts the card itself on the page. It is drawn by the album, which may still be on its way. */
const showCard = (screen, id) =>
  loadModule('album')
    .then(album => {
      const place = screen.querySelector('[data-card]');
      if (place && album.bigCard) place.replaceChildren(album.bigCard(id));
    })
    .catch(() => {});

/** what: 'level', or the card or outfit it is about. */
VIEW.guard = (what = 'level', next) => {
  const isPiece = typeof what === 'object',
    done = () => (next ? next() : goHome(isPiece ? 3 : 0)),
    notNow = next || (() => toPageBefore(done)), // the News lead here, too
    present = presentForJoining(),
    offer = present ? ` Join by ${dayInWords(present.lastDay)} and get ${present.packs} free packs.` : '',
    picture = isPiece && (what.outfit ? pepperInOutfit(what.id) : '<div class="deal" data-card></div>');
  return {
    ink: isPiece ? 'cobalt' : 'marigold',
    cls: 'sign',
    title: isPiece ? 'Save your cards?' : 'Save your game?',
    note: isPiece
      ? `${what.name} is only on this device. Sign up for free, and your cards are safe on any phone.`
      : `Your game is only on this device. Sign up for free, and it’s safe on any phone.${offer}`,
    back: null,
    body: isPiece
      ? `<span class="fit rword"><span>A rare me!</span></span>${picture}`
      : formStep('All yours', pepperInPose('box', 112, -4, 48), whatYouHaveHtml()),
    acts: [
      ['Sign up', () => join(done, notNow), 'go'],
      ['Not now', notNow],
    ],
    wire: screen => {
      setBack('guard', notNow);
      if (isPiece) showCard(screen, what.id);
    },
  };
};
