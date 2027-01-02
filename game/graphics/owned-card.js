// Shows any card or outfit a player owns, made on the phone out of the pictures the game already has. Same look and same use as mountCard (foil-card.js).
//   const card = mountOwned(canvas, 'soup', { pics, depth, lines, font });  await card.ready;  card.size(w, h);  each frame: card.render(now)
// It loads <id>-b.webp, <id>-f.webp where she is cut out (outfits: o_<id>-…), and <depth><id>.webp (2 KB). The print is drawn (card-print.js),
// the etching is worked out by the chip (card-etching.js).
import { wait } from '../lib/waiting.js';
import { LAYERED, NINE_LIVES, SIN_PACK, paintedCard } from '../rules/printed-cards.js';
import { pieceById } from '../rules/piece-catalog.js';
import { DEPTH_FOLDER, LARGE_FOLDER, NINE_LIVES_FOLDER, SIN_PACK_FOLDER } from '../art.js';
import { wakeCardChip } from './card-chip.js';
import { drawDepth, drawEtching, etchingTools, sendSheet } from './card-etching.js';
import { layOutCard, printPlates } from './card-prep.js';
import { isWanted } from './card-textures.js';
import { mountFinger } from './finger-card.js';
import { mountCard } from './foil-card.js';
import { mountLayered } from './layered-card.js';
import { living } from './living-paintings.js';

const BACK_DOTS = 0.8; // for each unit of the print. The back is the same for all cards of a shape

/** Calls make once, when it is needed first. */
const once = make => {
  let made;
  return () => (made ||= make());
};

/**
 * The pictures of one card, for mountCard: name in the shader -> [name to share it by, kind, how to make it].
 * dots: for each unit of the print; pause: waits for a quiet moment, between two steps of the work
 */
function picturesOf(card, { pics, depth, dots, pause }) {
  const layers = once(() => layOutCard(card, pics, depth, pause)),
    print = once(() => printPlates(card, dots, card.font, pause)),
    back = once(() => printPlates({ print: 'back', shape: card.shape }, BACK_DOTS, card.font, pause)),
    own = `own:${card.id}:${dots}:${card.line}:`,
    shared = `own:back:${card.shape}:`;
  /** One of several pictures made together. Each goes to the chip in a moment of its own. */
  const part = (made, name) => async () => {
    const all = await made();
    await pause();
    return all[name];
  };
  return chip => {
    let sheets = null, // how near everything is, until both steps of the etching have read it
      depthDrawn = null;
    /** What the etching starts from, or null when nobody wants it any more. */
    async function start(entry) {
      const [laidOut] = await Promise.all([layers(), etchingTools(chip)]),
        painting = chip.textures.get(own + 'art');
      await painting?.done;
      await pause();
      if (!painting || !isWanted(chip, painting)) return null;
      sheets ||= sendSheet(chip.gl, laidOut.low);
      return isWanted(chip, entry) ? { laidOut, painting: painting.texture } : null;
    }
    async function makeDepth(_, entry) {
      const from = await start(entry);
      if (from) await drawDepth(chip, entry.texture, from.painting, sheets);
    }
    async function makeEtching(_, entry) {
      await depthDrawn;
      const from = await start(entry),
        depthEntry = chip.textures.get(own + 'geo');
      if (from && depthEntry && isWanted(chip, depthEntry))
        await drawEtching(chip, entry.texture, from.painting, sheets, depthEntry.texture, from.laidOut.hi);
      chip.gl.deleteTexture(sheets);
      sheets = null;
    }
    return {
      tArt: [own + 'art', 'c', part(layers, 'art')],
      tBg: [own + 'bg', 'c', part(layers, 'bg')],
      tGeo: [own + 'geo', 'g', (_, entry) => (depthDrawn = makeDepth(_, entry))],
      tTex: [own + 'tex', 'g', makeEtching],
      tInk: [own + 'ink', 'a', part(print, 'ink')],
      tMask: [own + 'mask', 'c', part(print, 'mask')],
      bInk: [shared + 'ink', 'a', part(back, 'ink')],
      bMask: [shared + 'mask', 'c', part(back, 'mask')],
    };
  };
}

/** Where a picture lies on the card, [x, y, width] in units of the print, as the shader wants it: [x, y, 1 / width, 1 / height] in parts of the card */
const placeOf = ([x, y, width]) => [x / 1000, y / 1400, 1000 / width, 1050 / width];

/**
 * lines: what Pepper says about her cards, by id. font: where the font of the print is. dots: for each unit of the print.
 * pause: waits for a quiet moment, when somebody plays something meanwhile. rest: see mountCard.
 */
export function mountOwned(
  canvas,
  id,
  { pics = LARGE_FOLDER, depth = DEPTH_FOLDER, lines = {}, font, dots = 1, pause = () => wait(0), ...rest } = {},
) {
  const layered = LAYERED.get(id);
  if (layered)
    return (layered.look ? mountFinger : mountLayered)(canvas, layered, { ...rest, sentence: lines[id], font });
  const ahead = NINE_LIVES.get(id) || SIN_PACK.get(id);
  if (ahead)
    return mountCard(canvas, ahead, { ...rest, assets: SIN_PACK.has(id) ? SIN_PACK_FOLDER : NINE_LIVES_FOLDER });
  const card = paintedCard(id, lines[id] || '');
  if (!card) throw Error('no such card: ' + id);
  const [room, her = room] = card.place;
  card.font = font;
  card.living = living(pieceById(id));
  card.pic = placeOf(room);
  card.her = placeOf(her);
  return mountCard(canvas, card, { ...rest, source: picturesOf(card, { pics, depth, dots, pause }) });
}

/** The chip, once its first program is built. */
export const awake = wakeCardChip;
