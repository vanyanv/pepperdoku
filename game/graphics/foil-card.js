// Shows one card: a printed object with depth, foil and an edge, which answers to the finger and the light.
//   const card = mountCard(canvas, print);  await card.ready;  card.size(340, 480);  each frame: card.render(performance.now())
// How it is held, turned and drawn is the same for all cards: card-on-canvas.js. This file says what is special about one of paper and foil.
import { glColorOf } from '../lib/colors.js';
import { programFor } from './card-chip.js';
import { BODY, CARD_KIND, FOIL, SHAPE, USUAL_ZOOM, ZOOM } from './card-materials.js';
import { mountOnCanvas } from './card-on-canvas.js';

const WHOLE = [0, 0, 1, 1],
  LIME = '#dcec3a',
  LIME_ON_BACK = [0.86, 0.925, 0.227],
  PAPER = [0.97, 0.95, 0.9];

/** The pictures of a card that was printed ahead (tools/nine.py, tools/sin.py): name in the shader -> [address, kind]. bInk and bMask are its back. */
function printedAhead(card, folder) {
  const pictures = {},
    start = folder + card.id;
  if (card.art !== false)
    Object.assign(pictures, {
      tArt: [start + '-art.webp', 'c'],
      tBg: [start + '-bg.webp', 'c'],
      tGeo: [start + '-geo.webp', 'g'],
      tTex: [start + '-tex.webp', 'g'],
    });
  if (card.num || (card.kind === 'life' && !card.set)) pictures.tNum = [start + '-num.webp', 'g'];
  return Object.assign(pictures, {
    tInk: [start + '-ink.webp', 'a'],
    tMask: [start + '-mask.webp', 'c'],
    bInk: [folder + 'back-ink.webp', 'a'],
    bMask: [folder + 'back-mask.webp', 'c'],
  });
}

/** Where the window with the painting is on the card, and the painting in it. */
function sendWindow(gl, u, card, [x, y, width, height]) {
  const middle = card.cy ?? 0.5;
  gl.uniform4f(u.uWin, x, y - middle * (width - height) - (card.lift || 0) * width, 1 / width, 1 / width);
}

/** Everything the shader wants to know about the card itself. film: see showFilm in card-on-canvas.js; pictures: its textures, by name */
function sendCard(gl, u, card, colors, { back, film, seconds, lampOn, pictures }) {
  const own = card.body || BODY[card.kind],
    body = back ? BODY.back : own,
    at = card.at || [0.5, 0.4];
  gl.uniform4f(u.uTune, ...(card.tune || [1, 0.3, 1, 1]));
  if (back) gl.uniform4f(u.uAt, 0.1, 0.28, 0, 0);
  else gl.uniform4f(u.uAt, at[0] - 0.5, 0.7 - at[1] * 1.4, 0, 0);
  // a film fills the painting, where the card says where that is, or else the whole card
  gl.uniform4f(u.uFilm, back || card.pic ? 0 : film.part, 0, film.x, film.y);
  gl.uniform1f(u.uLoop, card.pic && film.isThere ? film.part : 0);
  gl.uniform4f(u.uPic, ...(card.pic || WHOLE));
  gl.uniform4f(u.uHer, ...(card.her || card.pic || WHOLE));
  gl.uniform3f(u.uInk, ...(back ? LIME_ON_BACK : colors.ink));
  gl.uniform3f(u.uNum, ...colors.number);
  gl.uniform3f(u.uCore, ...(card.core || PAPER));
  if (body[5] && !back) sendWindow(gl, u, card, body[5]);
  else gl.uniform4f(u.uWin, 0, 0, 1, 1);
  gl.uniform1f(u.uT, seconds);
  gl.uniform1f(u.uDeep, body[1] * (card.deep || 1));
  gl.uniform1f(u.uSink, body[2]);
  gl.uniform1f(u.uThick, own[0]);
  gl.uniform1f(u.uBack, +back);
  gl.uniform1f(u.uLamp, lampOn);
  gl.uniform1f(u.uSee, card.see || 0);
  gl.uniform1f(u.uNz, card.nz ?? 0.5);
  sendPrint(gl, u, card, body, { back, film, pictures });
}

function sendPrint(gl, u, card, body, { back, film, pictures }) {
  gl.uniform1f(u.uHasNum, +(!!pictures.tNum && !back));
  gl.uniform1f(u.uHasArt, +!!pictures.tArt);
  gl.uniform1f(u.uHole, +(card.kind === 'outfit' || !!card.hole));
  gl.uniform1f(u.uHoleY, card.hole ?? 0.622);
  gl.uniform1i(u.uShape, SHAPE[card.shape] || 0);
  gl.uniform1f(u.uZoom, ZOOM[card.kind] ?? USUAL_ZOOM);
  gl.uniform4f(u.uEyes, ...(card.eyes && !back ? card.eyes : [0, 0, 0, 0]));
  gl.uniform1f(u.uGrain, body[4]);
  gl.uniform1f(u.uVid, +film.isThere);
  gl.uniform1i(u.uKind, CARD_KIND[card.kind] ?? CARD_KIND.own);
  gl.uniform1i(u.uFoil, FOIL[card.foil] || 0);
  gl.uniform1i(u.uNFoil, FOIL[card.nfoil] ?? FOIL.etch);
  gl.uniform1i(u.uPFoil, FOIL[back ? body[3] : card.pfoil || body[3]]);
}

/**
 * canvas, still, room and what comes back: see mountOnCanvas.
 * card: how it is made, from data/prints-painted.js, prints-nine-lives.js or prints-sin-pack.js. What lives in its painting is in card.living.
 * assets: the folder of a card that was printed ahead. source: (chip) => its pictures, for one that is made on the phone (owned-card.js).
 */
export function mountCard(canvas, card, { assets = './a/', source, ...rest } = {}) {
  const colors = { ink: glColorOf(card.ink || LIME), number: glColorOf(card.nink || card.ink || LIME) },
    look = {
      pictures: chip => (source ? source(chip) : printedAhead(card, assets)),
      slots: back => ['tArt', 'tBg', 'tGeo', 'tTex', 'tNum', back ? 'bInk' : 'tInk', back ? 'bMask' : 'tMask'],
      program: chip => programFor(chip, card.living),
      send: (gl, uniforms, frame) => sendCard(gl, uniforms, card, colors, frame),
    };
  return mountOnCanvas(canvas, card, look, rest);
}
