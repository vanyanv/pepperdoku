// She puts an outfit on: it is saved, the whole game takes its color, and a poster says so.
import { pieceById } from '../../rules/piece-catalog.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import * as ui from '../../ui/screens.js';
import { parcel } from '../album/album.js';

const { HIGH, after, cheer, dress, end, feel, go, home } = ui;

export function wear(id) {
  if (!cards.setWear(id)) return ui.toast('Your phone couldn’t save that. Check that it has room left.', 4000);
  feel('success', 1);
  after(dress); // home and the board change behind the poster, after it has been drawn
  const outfit = pieceById(id),
    share = id !== 'none' && parcel(id),
    says = id === 'none' ? 'Just Pepper, as she is.' : `${outfit.name} is on.`;
  const poster = end({
    ink: outfit.ink,
    big: 'Ta-da',
    art: cheer(0),
    numb: HIGH,
    word: 'All dressed',
    main: 'Show me',
    note: `${says}${people.on?.() ? ' Your friends see it too.' : ''}`,
    go: () => home(0),
    tabs: [['Change', () => go('wardrobe')], ...(share ? [['Share', () => share.send()]] : [])],
    back: () => go('wardrobe'),
  });
  if (share) share.ahead(poster.querySelector('.acts button:last-child'));
  return undefined;
}
