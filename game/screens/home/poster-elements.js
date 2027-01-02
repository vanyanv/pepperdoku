// Puts the posters and the buttons at the bottom into the page, once, when the game starts, and gives their elements to the other files of this folder.
import { WAYS } from '../../parts/mode-list.js';
import { $ } from '../../lib/dom.js';
import { inkColor, pager } from '../../ui/app-element.js';
import { POSTERS } from './posters.js';

/** By poster, for its button at the bottom. */
const ICONS = {
  level:
    '<path d="M3 3h11v11H3zM18 3h11v11H18zM3 18h11v11H3z"/><path d="M18 18h11v11H18z" fill="none" stroke="currentColor" stroke-width="4"/>',
  daily:
    '<path d="M2 6h28v24H2zM7 1h5v8H7zM20 1h5v8h-5z"/><path d="M8 19l6 6L25 13" fill="none" stroke="var(--on)" stroke-width="4.5"/>',
  modes: '<path d="M1 2h30v8H1zM1 12h30v8H1zM1 22h30v8H1z"/>',
  cards: '<path d="M2 8l14-4 7 22-14 4z"/><path d="M15 3h15v23H15z" stroke="var(--on)" stroke-width="2.5"/>',
  outfits:
    '<path d="M1 5l12 6h6l12-6v21l-12-6h-6L1 26z"/><path d="M12 11h8v9h-8z" stroke="var(--on)" stroke-width="2.5"/>',
  friends:
    '<path d="M9 5l4 5h7l4-5v18l-4 5h-7l-4-5z"/><path d="M14 16h.01M20 16h.01" stroke="var(--on)" stroke-width="4" stroke-linecap="square"/><path d="M1 9l3 3h2v13H3l-2-3zM31 9l-3 3h-1v13h2l2-3z"/>',
};

const bandHtml = way =>
  `<button class="bd ${way.id}" style="--c:${inkColor(way.ink)}">${way.art}<b>${way.name}</b><small></small></button>`;
function posterHtml(poster) {
  const inside = `${poster.press ? '<span class="twin" aria-hidden="true"><span class="go"></span></span>' : ''}<span class="in"><span class="fit"><span></span></span>${poster.art}</span><span class="slab"><b></b><i></i></span>`,
    start = `<div class="poster ${poster.duo || poster.press ? 'duos ' : ''}p-${poster.id}" style="--ink:${inkColor(poster.ink)}">`;
  if (poster.id === 'modes')
    return `${start}<div class="hit">${inside}</div><div class="bands">${WAYS.map(bandHtml).join('')}</div></div>`;
  if (poster.duo)
    return `${start}<button class="hit">${inside}</button><div class="twin">${poster.duo.map(([words, , cls = '']) => `<button class="${cls}">${typeof words === 'string' ? words : ''}</button>`).join('')}</div></div>`;
  if (poster.hasTreats) return `${start}<button class="hit">${inside}</button><span class="slot"></span></div>`;
  return `<button${start.slice('<div'.length)}${inside}</button>`;
}
const tabHtml = poster =>
  `<button style="--c:${inkColor(poster.ink)}"><svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">${ICONS[poster.id]}</svg><span>${poster.tab}</span><i></i></button>`;

export const homeScreen = $('#home'),
  tabBar = $('#index');
pager.innerHTML = POSTERS.map(posterHtml).join('');
tabBar.innerHTML = POSTERS.map(tabHtml).join('');

/** In the order of POSTERS, like the two lists below. hit: what a tap on the poster meets. press: the words on its one button. */
export const posterElements = [...pager.children].map(poster => ({
  poster,
  hit: poster.querySelector('.hit') || poster,
  big: poster.querySelector('.fit span'),
  word: poster.querySelector('.slab b'),
  note: poster.querySelector('.slab i'),
  press: poster.querySelector('.twin span'),
  slab: poster.querySelector('.slab'),
  /** The two buttons of a poster that has two. */
  duo: [...poster.querySelectorAll('.twin button')],
}));
export const tabs = [...tabBar.children];

/** The place of a poster by its name. */
export const placeOf = id => POSTERS.findIndex(poster => poster.id === id);
/** The elements of a poster by its name. */
export const elementsOf = id => posterElements[placeOf(id)];

/** Which poster is in front. Only home.js changes it. */
export const front = { at: 0 };

/** Writes a text only when it is another one. True when it was. */
export function setText(element, text) {
  if (element.textContent === text) return false;
  element.textContent = text;
  return true;
}
