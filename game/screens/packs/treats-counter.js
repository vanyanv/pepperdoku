// The black counter at the top left of the packs: treats, stars and free packs. It opens the page that explains them.
import { cards } from '../../state/collection/collection.js';
import { counted, formatNumber, plural } from '../../lib/numbers.js';
import { FISH } from '../../ui/icons.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';

export const STAR_ICON =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#c9a9ff" d="M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z"/></svg>';

export function treatsCounter() {
  const { treats, stars, free } = cards,
    label = [counted(treats, 'treat'), counted(stars, 'star'), ...(free ? [counted(free, 'free pack')] : [])].join(
      ', ',
    );
  return `<button class="purse" data-purse aria-label="${label}. How to earn more">${FISH}<span>${formatNumber(treats)}<small>${plural(treats, 'treat')}</small></span>${STAR_ICON}<span data-stars>${formatNumber(stars)}<small>${plural(stars, 'star')}</small></span>${free ? `<em>${free} free</em>` : ''}</button>`;
}

/** A finger on the stars gets the stars, everything else the treats. */
function openPage(event) {
  feel('light', 1);
  const starIcon = event.currentTarget.querySelector('[data-stars]').previousElementSibling,
    isFinger = event.detail > 0, // 0: it was pressed with the keyboard, which has no place
    isOnStars = event.clientX >= starIcon.getBoundingClientRect().left - 4 && !event.target.closest('em');
  openScreen(isFinger && isOnStars ? 'stars' : 'treats');
}
/** Gives the counter in this element its job. */
export const wireCounter = inside => {
  inside.querySelector('[data-purse]').onclick = openPage;
};
/** Counts again. */
export function renewCounter(inside) {
  inside.querySelector('.purse').outerHTML = treatsCounter();
  wireCounter(inside);
}
