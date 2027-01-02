// From one large card to the next, by "Next" or a flick: through the list the card was opened from, in its order, and around.
import { largeCard } from '../../parts/card/live-card.js';
import { fetchNextCard } from '../../parts/card/next-card.js';
import { currentScreen } from '../../ui/current-screen.js';
import { moves } from '../../ui/motion-slot.js';
import { wipeAway } from '../../ui/show-screen.js';
import { toast } from '../../ui/toast.js';

/** What is there is thrown off, and the other one comes in. */
function throwOff(step, showOther) {
  if (moves.on && moves.toss) moves.toss(currentScreen.querySelector('.deal > *'), -step, showOther);
  else wipeAway('var(--k)', showOther);
}

/**
 * list: the ids of the pieces to go through. open(id): opens another one. alone: what is said when there is no other.
 * Answers { next: the id behind "Next", or null. step(1 or -1): goes there. buttons: "Next" as the big button, or none }
 */
export function createWalk(id, list, { open, alone }) {
  const ids = [...new Set(list)],
    at = ids.indexOf(id),
    neighbor = step => (at < 0 || ids.length < 2 ? null : ids[(at + step + ids.length) % ids.length]),
    step = by => {
      const other = neighbor(by);
      if (other) throwOff(by, () => open(other));
      else if (alone) toast(alone);
    };
  return { next: neighbor(1), step, buttons: cls => (neighbor(1) ? [['Next', () => step(1), cls]] : []) };
}

/** Puts the living card on its screen. share: from shareCard. Its button is the last one */
export function showLargeCard(screen, piece, walk, share) {
  const card = largeCard(piece.id, { onFlick: walk.step });
  screen.querySelector('.deal').replaceChildren(card);
  fetchNextCard(card, walk.next);
  share?.ahead(screen.querySelector('.acts button:last-child'));
}
