// What a shared link opens: the card or outfit it is about, or the same board to beat. Only loaded for somebody who comes with such a link.
// Everything we don't know opens the game as always.
import { largeCard } from '../../parts/card/live-card.js';
import { fitTitle } from '../../parts/card/card-title.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { pepperInOutfit } from '../../parts/pepper-pictures.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { loadModule } from '../../ui/screen-loader.js';
import { onShow } from '../../ui/show-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { $ } from '../../lib/dom.js';
import { describeChallenge } from './challenges.js';
import { firstLevelButton, isNewcomer, leaveLink } from './newcomer.js';
import { readLink } from './read-link.js';
import { describeFamily, describePiece } from './shared-piece.js';

/** The link that is on the screen, or '', and what its words depended on. */
let shown = '',
  shownFor = '';
const dependsOn = link => [isNewcomer(), cards.own(link.split('.')[0]), cards.prizes, people.young(), E.S.lvl].join();

const FAMILY_PLACE =
  '<div class="place big r6" role="img" aria-label="A family card"><b>?</b><span>Who is it?</span></div>';
/** piece: nothing for one of the family */
function cardScreen(piece, link) {
  const { word, ...words } = piece ? describePiece(piece, () => openScreen('shared', link)) : describeFamily();
  return {
    ...words,
    back: leaveLink,
    body: `<span class="fit rword"><span>${word}</span></span><div class="deal">${piece ? '' : FAMILY_PLACE}</div>`,
    wire: screen => {
      if (piece) screen.querySelector('.deal').replaceChildren(largeCard(piece.id));
      else fitTitle(screen);
    },
  };
}
function challengeScreen(link) {
  const { ink, big, title, what, then, acts: usual } = describeChallenge(link),
    isNew = isNewcomer(),
    acts = isNew ? [firstLevelButton()] : usual,
    [mainWords, mainAction] = acts[0];
  return {
    ink,
    cls: 'hello',
    title: isNew ? 'Your turn' : title,
    note: isNew ? `${what} Learn it on one small board, then it’s your turn.` : `${what} ${then}`.trim(),
    back: leaveLink,
    acts,
    body: `<button class="poster" aria-label="${mainWords}"><span class="fit"><span>${big}</span></span>${isNew ? pepperInOutfit('none') : pepperInOutfit()}</button>`,
    wire: screen =>
      onEach(screen, '.poster', () => {
        feel('light', 1);
        mainAction();
      }),
  };
}

/** text: what stands behind #see= in the address */
VIEW.shared = (text = '') => {
  const link = readLink(text);
  if (!link) {
    queueMicrotask(leaveLink);
    return null;
  }
  shown = text;
  shownFor = dependsOn(text);
  if (isNewcomer()) loadModule('tour').catch(() => {}); // so the first level is quick
  return link.kind === 'piece' || link.kind === 'secret' ? cardScreen(link.piece, text) : challengeScreen(link);
};
/** Shows what a link is about. False when that is nothing, and then the game starts as always. */
export function open(text) {
  if (!readLink(text)) return false;
  openScreen('shared', text);
  return true;
}

/* ---------- while it is on the screen ---------- */
onShow(() => {
  if (currentScreen.id !== 'shared') shown = '';
});
/** The account this browser forgot came back meanwhile: the same thing, for the player it is now. */
E.on('adopt', () => {
  if (shown) openScreen('shared', shown);
});
const isSheetOpen = () => !$('#sheet').hidden;
for (const event of ['cards', 'people'])
  E.on(event, () => {
    if (shown && currentScreen.id === 'shared' && !isSheetOpen() && dependsOn(shown) !== shownFor)
      openScreen('shared', shown);
  });
