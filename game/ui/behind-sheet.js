// What a sheet does to the page behind it: nothing there can be reached, and the window around the game goes dark.
import { $ } from '../lib/dom.js';
import { app, pager } from './app-element.js';
import { currentScreen } from './current-screen.js';

/* Classes on the body for the dark around the game on a computer. As body:has(#sheet:not([hidden])) every piece of page that came or went made the browser
   look at the style of everything on the screen again, 15 ms a time on a slow phone. No :has() above a screen, or on one */
for (const [id, className] of [
  ['sheet', 'sheeted'],
  ['open', 'opening'],
]) {
  const element = $('#' + id);
  new MutationObserver(() => {
    document.body.classList.toggle(className, !element.hidden);
  }).observe(element, { attributes: true, attributeFilter: ['hidden'] });
}

let nextPiece = 0;
/**
 * Home gets `inert` piece by piece, one in every picture: the whole of it at once was 170 elements to style, 25 ms and more on a slow phone.
 * What a finger can reach is free again at once, the posters to its left and right after that.
 */
function setHomeInert(home, inert) {
  const pieces = [...home.children]
    .flatMap(element => (element === pager ? [...element.children] : element))
    .filter(element => element.inert !== inert);
  const step = () => {
    const piece = pieces.shift();
    if (piece) {
      piece.inert = inert;
      nextPiece = requestAnimationFrame(step);
    } else if (home.inert !== inert) home.inert = inert;
  };
  if (!inert) {
    if (home.inert) home.inert = false;
    for (const piece of pieces.splice(0))
      if (piece.matches('.poster:not(.on)')) pieces.push(piece);
      else piece.inert = false;
  }
  step();
}

/** After a sheet came or went. Only the screen under it is inert; one that is away is hidden, which is enough. Changing it styles every element in it anew, so that is never done while a finger waits. */
export function updateBehindSheet() {
  const isSheetUp = !$('#sheet').hidden;
  cancelAnimationFrame(nextPiece);
  for (const screen of app.querySelectorAll('.scr')) {
    const inert = isSheetUp && screen === currentScreen;
    if (screen.id === 'home') setHomeInert(screen, inert);
    else if (screen.inert !== inert) screen.inert = inert;
  }
}
