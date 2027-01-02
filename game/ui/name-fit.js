// Names in a narrow place: nicknames and cards, where one word can be as wide as fourteen W.
import { app } from './app-element.js';
import { currentScreen } from './current-screen.js';
import { textWidths } from './letter-widths.js';

/** Where such names stand. A new list with names gets a place here. */
const NAMES = '#stars .nm,.rq b,#hidden .line>span,.table li b,.podium .nm,.suits em b';
const SMALLEST = 15; // px

/** Browsers on some computers round every letter up to whole pixels, so small text is wider than it should be there. How much, measured once. */
let rounding = 0;
function measureRounding() {
  if (rounding) return;
  const probe = document.createElement('span'),
    text = 'Strawberries';
  probe.textContent = text;
  probe.style.cssText =
    'position:absolute;visibility:hidden;white-space:nowrap;font-size:15px;font-weight:900;font-stretch:50%';
  app.append(probe);
  rounding = Math.max(1, Math.min(1.25, probe.getBoundingClientRect().width / 15 / textWidths(text)[0]));
  probe.remove();
}

/** The widths of the longest word, at font-stretch 50 and 100. */
const longestWord = text =>
  text
    .split(/\s+/)
    .map(textWidths)
    .reduce((longest, widths) => (widths[0] > longest[0] ? widths : longest), [0, 0, 0]);

/** One name: the longest word condenses until it fits, and only then gets smaller. */
function fitName(name, { width, size, stretch }) {
  if (!width) return;
  const [narrow, normal] = longestWord(name.textContent),
    room = (width - 1) / size / rounding,
    now = narrow + ((normal - narrow) * (stretch - 50)) / 50;
  if (now <= room) return;
  name.style.fontStretch = Math.max(50, Math.floor(50 + (50 * (room - narrow)) / (normal - narrow))) + '%';
  if (narrow > room) name.style.fontSize = Math.max(SMALLEST, Math.floor(((size * room) / narrow) * 10) / 10) + 'px';
}

const boxOf = name => {
  const width = name.clientWidth,
    style = getComputedStyle(name);
  return { width, size: parseFloat(style.fontSize), stretch: parseFloat(style.fontStretch) };
};

/**
 * Fits every name in `inside`. First all reads, then all writes.
 * like: a name in a row of the table that is on the screen already, so that new rows needn't be laid out to be measured
 */
export function fitNames(inside = currentScreen, like) {
  const names = [...inside.querySelectorAll(NAMES)];
  if (!names.length) return;
  measureRounding();
  // `like` may have been fitted itself: the room for the others is measured at the size a name has from the start
  const fitted = like && [like.style.fontSize, like.style.fontStretch];
  [...names, ...(like ? [like] : [])].forEach(({ style }) => {
    if (style.fontSize || style.fontStretch) style.fontSize = style.fontStretch = '';
  });
  // rows of the table are all alike
  const model = like || (names[0].closest('.table') && names[0]),
    shared = model && boxOf(model);
  if (fitted && !names.includes(like)) [like.style.fontSize, like.style.fontStretch] = fitted;
  names.map(name => [name, shared || boxOf(name)]).forEach(([name, box]) => fitName(name, box));
}
