// A card made of painted layers that stand apart: a far place, a frame one looks through, and Pepper, who steps out of it. Each kind is made of something else:
//   regular, rare  a painting behind a frame      superRare  she leaps through a frame of stone      fullArt  no frame, a whole world and a wave before her
//   legendary      black metal, and the night sky inside her fur      special  one solid piece of gold or jade      movie  lightning, and the film plays behind the frame
//   outfit         a tag of cut metal
// The same use as mountCard (foil-card.js). How it is held, turned and drawn is the same for all cards: card-on-canvas.js. The rows are in data/prints-cat-gods.js.
import { layeredSheet } from '../art.js';
import { glColorOf } from '../lib/colors.js';
import { lessMotion } from '../lib/less-motion.js';
import { mix } from '../lib/math.js';
import { LAYERS } from '../rules/layered-kinds.js';
import { mountOnCanvas } from './card-on-canvas.js';
import { prepareProgram } from './card-chip.js';
import { createEntrance } from './layered-entrance.js';
import { LAYERED_FRAGMENT } from './layered-shader.js';
import { printWords } from './layered-words.js';

const KINDS = ['superRare', 'fullArt', 'legendary', 'special', 'movie', 'regular', 'rare', 'outfit'], // their numbers in the shader
  INPUT_OF = { sky: 'tSky', mid: 'tMid', her: 'tHer', frame: 'tFrame' },
  PICTURES = ['tSky', 'tMid', 'tHer', 'tFrame', 'tText', 'tBack', ''], // slot 6 is empty: the film of every card is in slot 7
  SLOTS = [...PICTURES, 'tFilm'],
  WHITE = '#ffffff',
  LOWER = { fullArt: 0.55, others: 0.05 }, // where she comes up from, in card widths
  WAVE_LOWER = 0.7;

/** How large she is while she sleeps, far in the back */
export const ASLEEP_SIZE = 0.74;

/** Its layers: [input of the shader, address] */
const layersOf = card =>
  LAYERS[card.kind].map(part => [INPUT_OF[part], layeredSheet((part === 'frame' && card.frame) || card.id, part)]);

/** Where everything stands while she comes out. now: see createEntrance. Lengths are card widths, the middle of the card is 0, 0. */
function sendPlaces(gl, u, { kind, her, sky, mid, win, behind, plate }, now) {
  const [x, y, size, before] = her,
    asleep = 1 - now.out;
  gl.uniform4f(
    u.uHer,
    x,
    y - asleep * (kind === 'fullArt' ? LOWER.fullArt : LOWER.others),
    size * mix(ASLEEP_SIZE, 1, now.out),
    before * now.out,
  );
  gl.uniform4f(u.uSky, ...sky);
  gl.uniform4f(u.uMid, mid[0], mid[1], mid[2], mid[3] - (1 - now.rise) * WAVE_LOWER);
  gl.uniform4f(u.uWin, ...win);
  gl.uniform2f(u.uBeh, ...behind);
  gl.uniform3f(u.uPlate, ...plate);
}

/** What a row may leave out. her: [x, y, size, how far before the card]; sky, mid: [how far behind or before it, size, x, y]; win: the hole in the
 *  frame, [x, y, half its width, half its height]; behind: [from where down she is behind the frame, how soft]; plate: for the name, [top, bottom, half its width] */
const USUAL = {
  her: [0, 0, 1, 0],
  sky: [0, 1, 0, 0],
  mid: [0, 1, 0, 0],
  win: [0, 0, 0.5, 0.7],
  behind: [2, 0.01],
  plate: [1, 1, 0],
};

/**
 * canvas, still, room and what comes back: see mountOnCanvas. Also sleep() and wakeUp(): see layered-entrance.js.
 * row: how it is made, from data/prints-cat-gods.js. sentence: what Pepper says about it. font: where the font is, if the page doesn't have it
 */
export function mountLayered(canvas, row, { sentence = '', font, ...rest } = {}) {
  const card = { ...USUAL, ...row },
    ink = glColorOf(card.ink),
    light = glColorOf(card.light || WHITE),
    entrance = createEntrance(card.kind),
    look = {
      pictures: () => ({
        ...Object.fromEntries(layersOf(card).map(([input, address]) => [input, [address, 'a']])),
        tText: [`words:${card.id}:${sentence}`, 'a', () => printWords(card, sentence, font)],
        tBack: [layeredSheet(card.back, 'back'), 'c'],
      }),
      slots: () => PICTURES,
      prepare: chip => prepareProgram(chip, 'layered', LAYERED_FRAGMENT, SLOTS),
      program: chip => chip.others.get('layered'),
      move: entrance.move,
      send(gl, u, { back, film, seconds, lampOn }) {
        const now = entrance.now();
        sendPlaces(gl, u, card, now);
        gl.uniform4f(u.uAct, now.light, now.sweep, now.flash, now.inner);
        gl.uniform1i(u.uKind, KINDS.indexOf(card.kind));
        gl.uniform1i(u.uJade, card.jade ? 1 : 0);
        gl.uniform3f(u.uInk, ...ink);
        gl.uniform3f(u.uInk2, ...light);
        gl.uniform1f(u.uT, seconds);
        gl.uniform1f(u.uLamp, lampOn);
        gl.uniform1f(u.uBack, back ? 1 : 0);
        gl.uniform1f(u.uFilm, back ? 0 : film.part);
        gl.uniform1f(u.uVid, film.isThere ? 1 : 0);
        gl.uniform2f(u.uFit, film.x, film.y);
      },
    };
  return Object.assign(mountOnCanvas(canvas, card, look, rest), {
    sleep: entrance.sleep,
    wakeUp: () => entrance.wakeUp(!lessMotion()),
  });
}
