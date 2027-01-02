// The pages of a grid side by side, in motion. The browser itself moves them, so they hang on the finger the whole way, and the next one looks in at the
// right edge: there is more. Under the finger only the line below and the arrows change; pages are filled and emptied once it rests.
import { cardSmall } from '../../art.js';
import { clamp } from '../../lib/math.js';
import { savesData } from '../../parts/card/card-films.js';
import { calm } from '../../ui/display-mode.js';
import { feel } from '../../ui/touch-feel.js';
import { moves } from '../../ui/motion-slot.js';

const RESTS = 140, // ms without a movement
  CARDS_LIE = 900, // ms until the cards of a new screen lie still
  AHEAD = 450, // ms until the pictures of a page further on are fetched, once this one is there
  KEPT_AROUND = 3; // pages to each side that keep their cards

/* ---------- pictures ahead ---------- */
let fetching = 0;
function fetchPicturesSoon(pieces) {
  clearTimeout(fetching);
  if (!pieces.length || savesData()) return;
  fetching = setTimeout(() => {
    for (const piece of pieces) if (!piece.outfit) new Image().src = cardSmall(piece.id);
  }, AHEAD);
}

/* ---------- a hint for who never turned a page ---------- */
let knowsSwiping = false;
const NUDGE = [
  { transform: 'none' },
  { transform: 'none', offset: 7 / 18, easing: 'cubic-bezier(.3,0,.2,1)' },
  { transform: 'translateX(-46px)', offset: 11.4 / 18, easing: 'cubic-bezier(.4,0,.2,1)' },
  { transform: 'none' },
];
const NUDGE_MS = 1800; // the wait is in it: with a delay the page has to draw every picture of it
/** The cards slide aside once, the way a finger would push them. */
function nudge(strip) {
  if (knowsSwiping || calm.matches) return;
  // not the page itself: the strip would look for its snap points anew in every picture
  const movements = [...strip.children].slice(0, 2).map(leaf => leaf.firstElementChild.animate(NUDGE, NUDGE_MS));
  strip.addEventListener('pointerdown', () => movements.forEach(movement => movement.cancel()), { once: true });
}

/** An arrow: where it leads, or that it leads nowhere. */
function labelArrow(button, isOff, text) {
  button.classList.toggle('off', isOff);
  if (isOff) button.setAttribute('aria-disabled', 'true');
  else button.removeAttribute('aria-disabled');
  button.querySelector('.vh').textContent = text;
}

export class CardStrip {
  /** It is on its way to a page that was asked for, so the pages it passes don't count. */
  #isSent = false;
  #resting = 0;

  /** pages: the CardPages this shows */
  constructor(screen, strip, pages) {
    Object.assign(this, { screen, strip, pages });
    this.page = pages.page;
    this.leaves = [...strip.children];
    this.note = screen.querySelector('.slab i');
    this.arrows = screen.querySelectorAll('.acts .ar');
    this.width = this.#measure();
    if (this.page) strip.scrollLeft = this.page * this.width;
    this.#fill(this.page + 1);
    this.#onlyOpenPageAnswers();
    this.#resting = setTimeout(() => this.#settle(), moves.on ? CARDS_LIE : RESTS);
    if (!this.page) nudge(strip);
    this.#listen();
  }
  #measure() {
    return this.leaves[0].offsetWidth;
  }

  #fill(page) {
    const leaf = this.leaves[page];
    if (leaf && !leaf.firstChild) leaf.innerHTML = this.pages.pageHtml(page);
  }
  #onlyOpenPageAnswers() {
    this.leaves.forEach((leaf, page) => {
      leaf.inert = page !== this.page;
    });
  }
  #open(page) {
    const { pages } = this,
      last = pages.count - 1;
    this.page = page;
    knowsSwiping = true;
    this.#fill(page);
    pages.onTurn(page * pages.grid.perPage);
    this.note.textContent = pages.note(page);
    labelArrow(this.arrows[0], !page, page ? `Back to page ${page} of ${pages.count}` : 'This is the first page');
    labelArrow(
      this.arrows[1],
      page === last,
      page < last ? `On to page ${page + 2} of ${pages.count}` : 'This is the last page',
    );
    feel('selection', 1);
  }

  /** It lies still: the pages around the open one get their cards, those far away lose them. */
  #settle() {
    clearTimeout(this.#resting);
    this.#isSent = false;
    if (!this.screen.isConnected || !this.strip.isConnected) return;
    for (const step of [1, -1, 2]) this.#fill(this.page + step);
    this.#onlyOpenPageAnswers();
    this.leaves.forEach((leaf, page) => {
      if (Math.abs(page - this.page) > KEPT_AROUND && leaf.firstChild) leaf.replaceChildren();
    });
    fetchPicturesSoon(this.pages.piecesOn(this.page + 3));
  }
  #settleSoon() {
    clearTimeout(this.#resting);
    this.#resting = setTimeout(() => this.#settle(), RESTS);
  }

  /** An arrow, or a tap on the edge of another page. step: 1 or -1 */
  move(step) {
    const page = this.page + step;
    if (page < 0 || page >= this.pages.count) return;
    this.#isSent = true;
    this.#open(page);
    this.strip.scrollTo({ left: page * this.#measure(), behavior: calm.matches ? 'instant' : 'smooth' });
    this.#settleSoon();
  }

  #listen() {
    const { strip } = this;
    strip.addEventListener('scroll', () => this.#follow(), { passive: true });
    strip.addEventListener(
      'pointerdown',
      () => {
        this.#isSent = false;
        this.width = this.#measure();
      },
      { passive: true },
    );
    strip.addEventListener('click', event => this.#tapBeside(event), true);
  }
  #follow() {
    if (!this.#isSent) {
      const page = clamp(Math.round(this.strip.scrollLeft / this.width), 0, this.pages.count - 1);
      if (page !== this.page) this.#open(page);
    }
    this.#settleSoon();
  }
  /** The edge of the next page is no card to open: it brings that page. */
  #tapBeside(event) {
    const leaf = event.target.closest('.pg-leaf');
    if (leaf === this.leaves[this.page]) return;
    event.stopPropagation();
    if (leaf) {
      this.move(Math.sign(this.leaves.indexOf(leaf) - this.page));
      return;
    }
    const middle = this.strip.getBoundingClientRect().left + this.width / 2;
    this.move(event.clientX > middle ? 1 : -1);
  }
}
