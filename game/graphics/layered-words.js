// The words on a layered card (layered-card.js): her name, and the sentence under it, in the letters of the game. 1000 x 1400 units.
import { makeDrawing } from '../lib/pictures.js';
import { loadPrintFont } from './card-print.js';

const NAME_FONT = '900 expanded',
  LINE_FONT = '650 semi-condensed 38px Anybody',
  LINE_STEP = 42,
  UNDER_NAME = 54; // from the foot of the name to the foot of the first line

/** The sentence in rows that are about as long as each other. */
function rowsOf(pen, sentence, widest) {
  const whole = pen.measureText(sentence).width,
    most = whole > widest ? Math.min(widest, whole / 2 + 70) : widest,
    rows = [];
  let row = '';
  for (const word of sentence.split(' ')) {
    const longer = row ? `${row} ${word}` : word;
    if (row && pen.measureText(longer).width > most) {
      rows.push(row);
      row = word;
    } else row = longer;
  }
  return [...rows, row];
}

/**
 * A canvas with both, to lie over the card. card: { name: [a row, another], text: { y: the foot of the first row above a sentence of one row, size, max: how wide at most,
 * wide: the same for the sentence, line: false without one, color, soft: of the sentence, stroke: of the outline } }
 * sentence: what Pepper says about it. font: where the font is, if the page doesn't have it
 */
export async function printWords({ name, text }, sentence, font) {
  await loadPrintFont(font);
  const [canvas, pen] = makeDrawing(1000, 1400),
    fontOf = size => `${NAME_FONT} ${size}px Anybody`;
  pen.textAlign = 'center';
  pen.lineJoin = 'round';
  pen.font = fontOf(text.size);
  const widest = Math.max(...name.map(row => pen.measureText(row).width)),
    size = text.size * Math.min(1, text.max / widest);
  pen.font = LINE_FONT;
  const rows = text.line && sentence ? rowsOf(pen, sentence, text.wide || text.max) : [];
  let y = text.y - (Math.max(0, rows.length - 1) * LINE_STEP) / 2; // a longer sentence moves the name up, so that both stay in the middle of their plate
  pen.font = fontOf(size);
  for (const row of name) {
    if (text.stroke) {
      pen.lineWidth = size * 0.2;
      pen.strokeStyle = text.stroke;
      pen.strokeText(row, 500, y);
    }
    pen.fillStyle = text.color;
    pen.fillText(row, 500, y);
    y += size * 0.98;
  }
  y += UNDER_NAME - size * 0.98;
  pen.font = LINE_FONT;
  pen.fillStyle = text.soft;
  for (const row of rows) {
    pen.fillText(row, 500, y);
    y += LINE_STEP;
  }
  return canvas;
}
