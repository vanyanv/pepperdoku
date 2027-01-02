// The pictures of shared links in src/og, and a note of what each was made from, so only those whose source changed are made again.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PREVIEW_INKS } from './texts.js';

/** Raise this by one after a change to draw.js that shows. Then every picture counts as out of date, and node og.mjs makes them all again. */
const DRAWING = 1;
/** For ImageMagick: about 60 KB each, and still clean around the letters */
export const JPG = ['-strip', '-sampling-factor', '4:2:0', '-interlace', 'Plane', '-quality', '44'];
/** The game's letters, in the game's folder */
export const LETTERS = 'anybody.woff2';
/** Where the pictures are. They are meant to be committed, so machines without a browser and ImageMagick can still build. */
export const PICTURES = fileURLToPath(new URL('../src/og', import.meta.url));
const NOTE = join(PICTURES, 'made-from.json');

const sum = (...parts) => {
  const h = createHash('sha256');
  for (const part of parts) h.update(part).update('\0');
  return h.digest('hex').slice(0, 12);
};
/** Returns a function that says what the picture of a thing is made from today, in twelve characters. */
export function stamper(game) {
  const how = sum(`drawing ${DRAWING}`, JPG.join(' '), readFileSync(join(game, LETTERS)));
  return ({ ink, pic, big, sub, by }) =>
    sum(how, readFileSync(join(game, pic)), JSON.stringify([PREVIEW_INKS[ink], big, sub, by]));
}

/** What the pictures were made from: id -> stamp */
export const readNote = () => (existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {});
export function writeNote(made) {
  const sorted = Object.entries(made).sort(([a], [b]) => (a < b ? -1 : 1));
  writeFileSync(NOTE, JSON.stringify(Object.fromEntries(sorted), null, 1) + '\n');
}

/** The ids whose picture doesn't belong to today's game any more, or is missing. all: from things() in texts.js. game: the game's folder */
export function stalePictures(all, game) {
  const made = readNote(),
    stamp = stamper(game);
  return [...all]
    .filter(([id, thing]) => made[id] !== stamp(thing) || !existsSync(join(PICTURES, id + '.jpg')))
    .map(([id]) => id);
}
