// A long list of cards as pages side by side: the html, the line below, the arrows. How the pages move under a finger is in card-strip.js.
import { pageButtons, pageInWords } from '../../ui/pages.js';
import { CardStrip } from './card-strip.js';
import { gridPage } from './card-grid.js';

export class CardPages {
  #strip = null;

  /**
   * pieces: all of them. grid: from gridFor. tile(piece): its html. first: the place of a piece on the page to open
   * says(page): what the line below says, without the number of the page. onTurn(first): a page was opened; first: the place of its first piece. That is what
   * a screen keeps, and not the page: on a turned phone another number of cards fits
   */
  constructor({ pieces, grid, tile, first = 0, says, onTurn }) {
    Object.assign(this, { pieces, grid, tile, says, onTurn });
    this.count = Math.max(1, Math.ceil(pieces.length / grid.perPage));
    this.page = Math.min(this.count - 1, Math.floor(first / grid.perPage));
  }

  piecesOn(page) {
    const { perPage } = this.grid;
    return this.pieces.slice(page * perPage, (page + 1) * perPage);
  }
  pageHtml(page) {
    return gridPage(this.grid, this.piecesOn(page).map(this.tile));
  }
  /** All pages, and cards only on the open one: the others get theirs when they come near. */
  html() {
    if (this.count < 2) return this.pageHtml(0);
    const leaves = Array.from({ length: this.count }, (_, page) => {
      const cards = page === this.page ? this.pageHtml(page) : '';
      return `<div class="pg-leaf">${cards}</div>`;
    });
    return `<div class="pg-strip">${leaves.join('')}</div>`;
  }
  note(page = this.page) {
    return this.says(page) + pageInWords(page, this.count);
  }
  /** The buttons of the screen: an arrow at each side, and the middle ones. The arrows move the strip instead of writing the screen anew. */
  buttons(...middle) {
    const all = pageButtons(this.page, this.count, () => {}, ...middle);
    if (this.count > 1) {
      all[0][1] = () => this.#strip?.move(-1);
      all.at(-1)[1] = () => this.#strip?.move(1);
    }
    return all;
  }
  /** Once the screen is there. */
  listen(screen) {
    const strip = screen.querySelector('.pg-strip');
    if (!strip) return;
    this.#strip = new CardStrip(screen, strip, this);
    screen.move = step => this.#strip.move(step); // tests turn the pages with it
  }
}
