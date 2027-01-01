// Prints a card the player owns, on the phone, in two canvases: its inks, and a plate that says what they are made of (red = foil, green = height,
// blue = where she may step over the print). 1000 x 1400 units, the same drawing language as tools/plates.js. Nothing is loaded but the font.
import { makeDrawing } from '../lib/pictures.js';
import { printBack } from './print-back.js';
import { DESIGNS } from './print-designs.js';
import { createPen, WIDTHS } from './print-pen.js';
import { printTag } from './print-tag.js';

const PRINTS = { ...DESIGNS, tag: printTag, back: printBack },
  PLATE_SIZE = 0.72; // of the inks: nobody sees that it is smaller

let font = null;
async function loadAll(address) {
  const fonts = self.fonts || document.fonts; // in a worker, or on the page
  try {
    if (address && ![...fonts].some(face => /anybody/i.test(face.family)))
      fonts.add(new FontFace('Anybody', `url(${address}) format('woff2')`, { weight: '100 900', stretch: '50% 150%' }));
    await Promise.all(WIDTHS.map(([width]) => fonts.load(`900 ${width} 40px Anybody`, 'Pepper')));
  } catch {} // then it is printed in another font
}
/** The font has to be there before anything is printed. The game has it already, a page on its own and a worker give its address. */
export const loadPrintFont = address => (font ||= loadAll(address));

function plate(size) {
  const [canvas, pen] = makeDrawing(Math.round(1000 * size), Math.round(1400 * size));
  pen.scale(size, size);
  pen.lineJoin = 'round';
  return [canvas, pen];
}
/** Both plates of a card: { ink, mask }. card.print: which design; dots: for each unit */
export function printCard(card, dots = 1) {
  const [ink, inkPen] = plate(dots),
    [mask, maskPen] = plate(dots * PLATE_SIZE);
  maskPen.fillStyle = '#000';
  maskPen.fillRect(0, 0, 1000, 1400);
  PRINTS[card.print](createPen(inkPen, maskPen), card);
  return { ink, mask };
}
