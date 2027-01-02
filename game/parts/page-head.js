// The colored head many pages begin with: one large word, and Pepper beside it. Styles: .acchead and .hero.
import { inkColor } from '../ui/app-element.js';

/** The head of a page that is a list. picture: HTML, mostly from cat() or topper(). */
export const pageHead = (word, picture, ink) =>
  `<div class="acchead" style="--c:${inkColor(ink)}"><span class="fit"><span>${word}</span></span>${picture}</div>`;

/** The same for a page under tabs, in the color of the page. */
export const pageHero = (word, picture) =>
  `<div class="hero pose"><span class="fit"><span>${word}</span></span>${picture}</div>`;
