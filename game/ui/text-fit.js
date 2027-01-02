// Text that fills its box: the width of the letters first, then a small squash. Done by arithmetic, see letter-widths.js:
// one read of the box, one write, and no layout in between.
import { currentScreen } from './current-screen.js';
import { textWidths } from './letter-widths.js';
import { fitNames } from './name-fit.js';
import { growSlab } from './slab-height.js';

const HIGH_LETTERS = 0.797, // how much of the font's size a text takes with letters that stand out at the top, and without
  LOW_LETTERS = 0.688,
  BASELINE = 0.7775;
const TITLE_WIDEST = 112, // font-stretch of a slab's title, in percent
  TITLE_NARROWEST = 52;

/** The empty part at the side of a letter, which grows with font-stretch. */
const sideBearing = stretch => (0.055 * (stretch - 50)) / 100;
/** How much of that the last letter has on its right: a 7 or a y goes nearly to its edge, and ran out of the box ("57"). */
const rightBearing = text => (/[7vxXYKV]$/.test(text) ? 0.2 : /[149wykALPQRWO]$/.test(text) ? 0.6 : 1);

/* ---------- .fit: a box that its text fills ---------- */
/** The font-stretch at which a text is as wide as the box. widths: at 50, 100 and 150. */
function stretchFor(width, [narrow, normal, wide]) {
  if (width <= narrow) return 50;
  if (width >= wide) return 150;
  if (width < normal) return 50 + (50 * (width - narrow)) / (normal - narrow);
  return 100 + (50 * (width - normal)) / (wide - normal);
}
const widthAt = (stretch, [narrow, normal, wide]) =>
  stretch < 100
    ? narrow + ((normal - narrow) * (stretch - 50)) / 50
    : normal + ((wide - normal) * (stretch - 100)) / 50;

const drawn = new WeakMap(); // box -> what it was fitted for
function fillBox(box, width, height) {
  const span = box.firstElementChild;
  if (!width || height < 8) {
    span.style.visibility = 'hidden';
    drawn.delete(box);
    return;
  }
  const text = span.textContent,
    key = `${text}|${width}|${height}`;
  if (drawn.get(box) === key) return;
  drawn.set(box, key);
  if (!text) return;
  const size = height / (/[dfklhbtij]/.test(text) ? HIGH_LETTERS : LOW_LETTERS),
    widths = textWidths(text).map((v, i) => v * size - size * sideBearing(50 + i * 50) * (1 + rightBearing(text))),
    stretch = stretchFor(width, widths),
    real = widthAt(stretch, widths),
    squash = Math.min(1.3, width / real),
    isRound = /^[\dCGOQS]/.test(text);
  const left = (width - real * squash) / 2 - size * sideBearing(stretch) * (isRound ? 0.62 : 1) * squash;
  span.style.cssText = `font-size:${size.toFixed(2)}px;font-stretch:${stretch.toFixed(1)}%;transform:translate(${left.toFixed(2)}px,${(height - size * BASELINE).toFixed(2)}px) scaleX(${squash.toFixed(4)})`;
}

/** Fits the text of a .fit box to that box. text: another one than it has. size: [width, height] of the box, when they are known. */
export function fitText(box, text, size) {
  if (text != null && box.firstElementChild.textContent !== String(text)) box.firstElementChild.textContent = text;
  fillBox(box, size ? size[0] : box.clientWidth, size ? size[1] : box.clientHeight);
}

/* ---------- the title of a slab: keeps its size, and narrows until it clears the corner button ---------- */
const titleBox = title => {
  const style = getComputedStyle(title);
  return {
    width: title.clientWidth || title.offsetWidth,
    size: parseFloat(style.fontSize),
    spacing: parseFloat(style.letterSpacing) || 0,
  };
};
function titleStretch(text, { width, size, spacing }) {
  const [narrow, normal, wide] = textWidths(text).map(v => v * size + spacing * text.length),
    room = width * 0.97 - 1;
  let stretch = 50;
  if (room >= wide) stretch = 150;
  else if (room > normal) stretch = 100 + (50 * (room - normal)) / (wide - normal);
  else if (room > narrow) stretch = 50 + (50 * (room - narrow)) / (normal - narrow);
  return Math.max(TITLE_NARROWEST, Math.min(TITLE_WIDEST, Math.floor(stretch))) + '%';
}
function narrowTitle(title, box) {
  if (!box.width) return;
  const stretch = titleStretch(title.textContent, box);
  if (title.style.fontStretch !== stretch) title.style.fontStretch = stretch;
}

/** Fits a slab's title. text: another one than it has. */
export function fitTitle(title, text) {
  if (text) title.textContent = text;
  narrowTitle(title, titleBox(title));
}
/** The font-stretch that title would get for each of these texts, with one look at its box. */
export const titleStretches = (title, texts) => {
  const box = titleBox(title);
  return texts.map(text => (box.width ? titleStretch(text, box) : ''));
};

/* ---------- a whole screen ---------- */
/**
 * Every .fit, title and name inside `screen`: first all reads, then all writes.
 * isNew: a new screen, whose slab may have to grow for its note. That is looked at first, so that it costs no layout of its own.
 */
export function fitScreen(screen = currentScreen, isNew) {
  if (isNew) growSlab(screen);
  const boxes = [...screen.querySelectorAll('.fit')].map(box => [box, box.clientWidth, box.clientHeight]),
    titles = [...screen.querySelectorAll('.slab b')].map(title => [title, titleBox(title)]);
  fitNames(screen);
  boxes.forEach(box => fillBox(...box));
  titles.forEach(title => narrowTitle(...title));
}
/** After the note in a slab has changed. onlySlab: nothing else on the screen depends on how high the slab is. */
export const makeRoomForNote = (screen, onlySlab) => {
  if (growSlab(screen) && !onlySlab) fitScreen(screen);
};
