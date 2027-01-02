// She puts an outfit on: it is saved, the whole game takes its color, and a poster says so.
import { pieceById } from '../../rules/piece-catalog.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { ABOVE_CHEERING, pepperCheering, pepperChangedClothes } from '../../parts/pepper-pictures.js';
import { afterPaint } from '../../ui/after-paint.js';
import { endPoster } from '../../parts/end-poster.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { shareCard } from '../../parts/card/share-card.js';

export function wear(id) {
  if (!cards.setWear(id)) return toast('Your phone couldn’t save that. Check that it has room left.', 4000);
  feel('success', 1);
  afterPaint(pepperChangedClothes); // home and the board change behind the poster, after it has been drawn
  const outfit = pieceById(id),
    share = id !== 'none' && shareCard(id),
    says = id === 'none' ? 'She wears no outfit now.' : `Now she wears “${outfit.name}”.`;
  const poster = endPoster({
    ink: outfit.ink,
    big: 'Ta-da',
    art: pepperCheering(0),
    numb: ABOVE_CHEERING,
    word: id === 'none' ? 'Just Pepper' : 'All dressed',
    main: 'Show me',
    note: `${says}${people.on?.() ? ' Your friends see it too.' : ''}`,
    go: () => goHome(0),
    tabs: [['Change', () => openScreen('wardrobe')], ...(share ? [['Share', () => share.send()]] : [])],
    back: () => openScreen('wardrobe'),
  });
  if (share) share.ahead(poster.querySelector('.acts button:last-child'));
  return undefined;
}
