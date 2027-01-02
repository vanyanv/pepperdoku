// A card or an outfit of a friend, as large as one of your own. What only makes sense for your own stays away.
import { escapeHtml } from '../../lib/text.js';
import { isFamily } from '../../rules/piece-catalog.js';
import { cards } from '../../state/collection/collection.js';
import { openScreen } from '../../ui/open-screen.js';
import { showLargeCard } from './card-walk.js';

/** name: whose it is. about: how rare it is and where it is found. walk: from createWalk. again(): opens this page */
export function theirCard(piece, { name, about, walk, back, again }) {
  const isMine = !!cards.own(piece.id),
    what = piece.outfit ? 'outfit' : 'card',
    acts = walk.buttons('go');
  if (!isMine && piece.pack >= 0)
    acts.push(['Find in packs', () => openScreen('packs', isFamily(piece) ? null : piece.pack, again)]);
  if (!walk.next) acts.unshift(['Done', back, 'go']);
  return {
    ink: 'k',
    cls: `show t${piece.outfit ? piece.r : piece.kind}`,
    back,
    title: piece.name,
    note: `${about} ${escapeHtml(name)} has this ${what}, ${isMine ? 'and so do you' : 'and you don’t yet'}.`,
    body: '<div class="deal"></div>',
    acts,
    wire: screen => showLargeCard(screen, piece, walk),
  };
}
