// Shows one card: a printed object with depth, foil and an edge, which answers to the finger and the light.
//   const card = mountCard(canvas, print);  await card.ready;  card.size(340, 480);  each frame: card.render(performance.now())
// All cards share one chip (card-chip.js). Nothing is drawn by itself: whoever shows the card asks for each frame.
import { glColorOf } from '../lib/colors.js';
import { lessMotion } from '../lib/less-motion.js';
import { clamp } from '../lib/math.js';
import { cardChip, programFor } from './card-chip.js';
import { BODY, CARD_KIND, FOIL, SHAPE, USUAL_ZOOM, ZOOM } from './card-materials.js';
import { createCardMovement } from './card-movement.js';
import { createSharpness } from './card-sharpness.js';
import { createFilmTexture, returnTexture, takeTexture } from './card-textures.js';
import { bindTexture } from './webgl-programs.js';

const EYE = 3.4, // how far away one looks at the card, in card widths
  FILM_SLOT = 7,
  WHOLE = [0, 0, 1, 1],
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

/** Where the card is turned to, as a matrix, column by column: first around its height, then its width, then a little in its plane. */
function turnTo(matrix, lean, angle) {
  const aroundHeight = lean.x * 0.42 + angle,
    aroundWidth = -lean.y * 0.36,
    inPlane = lean.x * lean.y * -0.03,
    cy = Math.cos(aroundHeight),
    sy = Math.sin(aroundHeight),
    cx = Math.cos(aroundWidth),
    sx = Math.sin(aroundWidth),
    cz = Math.cos(inPlane),
    sz = Math.sin(inPlane),
    both = [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx];
  for (let i = 0; i < 9; i += 3) {
    matrix[i] = cz * both[i] - sz * both[i + 1];
    matrix[i + 1] = sz * both[i] + cz * both[i + 1];
    matrix[i + 2] = both[i + 2];
  }
}

/** Where the window with the painting is on the card, and the painting in it. */
function sendWindow(gl, u, card, [x, y, width, height]) {
  const middle = card.cy ?? 0.5;
  gl.uniform4f(u.uWin, x, y - middle * (width - height) - (card.lift || 0) * width, 1 / width, 1 / width);
}

/** Everything the shader wants to know about the card itself. film: see showFilm in mountCard; pictures: its textures, by name */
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
 * canvas: where the card is shown. It is larger than the card: room is the part of it that the card takes, the rest is for corners that lean out and the shadow.
 * card: how it is made, from data/prints-painted.js, prints-nine-lives.js or prints-sin-pack.js. What lives in its painting is in card.living.
 * assets: the folder of a card that was printed ahead. source: (chip) => its pictures, for one that is made on the phone (owned-card.js).
 * still: it never sways. ready gives false when it can't be drawn, and then nothing else of it may be used but dispose.
 */
export function mountCard(canvas, card, { assets = './a/', still = false, room = 0.86, source } = {}) {
  const pen = canvas.getContext('2d'),
    isCalm = () => still || lessMotion(),
    movement = createCardMovement(isCalm),
    sharpness = createSharpness(),
    filmTexture = createFilmTexture(FILM_SLOT),
    { lean, turned, lamp } = movement,
    matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1],
    colors = { ink: glColorOf(card.ink || LIME), number: glColorOf(card.nink || card.ink || LIME) },
    playing = { film: null, part: 0 },
    frame = { back: false, film: { part: 0, isThere: false, x: 1, y: 1 }, seconds: 0, lampOn: 0, pictures: null };
  let chip = cardChip(),
    pictures = null,
    isLoaded = false,
    isGone = false,
    width = 340,
    height = 480,
    density = 1,
    last = 0;

  async function load() {
    const mine = chip;
    isLoaded = false;
    pictures = {};
    const needed = source ? source(chip) : printedAhead(card, assets);
    for (const [name, [address, kind, make]] of Object.entries(needed))
      pictures[name] = takeTexture(chip, address, kind, make);
    await Promise.all(Object.values(pictures).map(entry => entry.done));
    if (mine === chip) isLoaded = true;
    return true;
  }
  const ready = chip
    ? load().catch(e => {
        console.warn(e);
        return false;
      })
    : Promise.resolve(false);

  /** In points, and how many dots each of them has. */
  function size(w, h, dots = Math.min(window.devicePixelRatio || 1, 3)) {
    width = w;
    height = h;
    density = dots;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
  }
  /** How many card widths the canvas is wide. */
  const view = () => Math.max(1 / room, ((1.4 / room) * width) / height);

  /** The phone took the chip away: a new one, and all pictures again. */
  function startAgain() {
    chip = cardChip();
    if (!chip) return;
    filmTexture.forget();
    load();
  }
  function render(now = performance.now()) {
    if (isGone) return;
    const gap = now - last,
      seconds = last ? clamp(gap / 1000, 0, 0.05) : 0.016;
    last = now;
    if (!chip || chip.lost) return startAgain();
    if (!isLoaded) return movement.move(seconds, now / 1000);
    const part = sharpness.frame(gap);
    movement.move(seconds, now / 1000);
    draw(part);
  }

  function bindPictures(gl, back) {
    const bind = (slot, entry) => bindTexture(gl, slot, entry ? entry.texture : chip.empty);
    bind(0, pictures.tArt);
    bind(1, pictures.tBg);
    bind(2, pictures.tGeo);
    bind(3, pictures.tTex);
    bind(4, pictures.tNum);
    bind(5, back ? pictures.bInk : pictures.tInk);
    bind(6, back ? pictures.bMask : pictures.tMask);
  }
  /** The film that plays on it, if one does: how far it is open, and its shape next to that of a card. */
  function showFilm(gl) {
    const { film, part } = playing,
      shown = frame.film;
    shown.part = part;
    shown.isThere = false;
    shown.x = shown.y = 1;
    if (!film || !(part > 0) || !(film.readyState >= 2 || film.width)) return bindTexture(gl, FILM_SLOT, chip.empty);
    shown.isThere = filmTexture.bind(gl, film);
    const shape = (film.videoWidth || film.width) / (film.videoHeight || film.height) / (5 / 7);
    if (shape > 1) shown.x = 1 / shape;
    else shown.y = shape;
  }
  function sendView(gl, u, w, h, back) {
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3f(u.uView, view() / w, EYE, 0);
    gl.uniformMatrix3fv(u.uM, false, matrix);
    // the light stays in the room while the card leans, but not the lamp of the finger
    const away = 0.5 * (1 - lamp.on),
      x = back ? 0.24 : lamp.x - lean.x * away;
    gl.uniform3f(u.uKey, x, lamp.y + lean.y * away, lamp.z);
  }
  /** part: how many of its dots, see card-sharpness.js */
  function draw(part) {
    const { gl, canvas: shared } = chip,
      { program, uniforms } = programFor(chip, card.living),
      w = Math.max(2, Math.round(width * density * part)),
      h = Math.max(2, Math.round(height * density * part));
    if (shared.width < w || shared.height < h) {
      shared.width = Math.max(shared.width, w); // it only grows: a new size costs time, and all cards draw here
      shared.height = Math.max(shared.height, h);
    }
    turnTo(matrix, lean, turned.angle);
    const back = matrix[8] < 0;
    gl.useProgram(program);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    bindPictures(gl, back);
    showFilm(gl);
    frame.back = back;
    frame.seconds = isCalm() ? 0 : (last / 1000) % 3600;
    frame.lampOn = lamp.on;
    frame.pictures = pictures;
    sendView(gl, uniforms, w, h, back);
    sendCard(gl, uniforms, card, colors, frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(shared, 0, shared.height - h, w, h, 0, 0, canvas.width, canvas.height);
  }

  size(canvas.clientWidth || width, canvas.clientHeight || height);
  return {
    card,
    ready,
    size,
    render,
    /** Draws it as it is, with all dots, without moving on. For photographs. */
    draw: () => isLoaded && draw(1),
    /** Where the finger is, -1 to 1: the card leans that way. tilt(null) lets go. */
    tilt: movement.tilt,
    /** Turns it over, or to the side asked for: true is the back. */
    flip: movement.flip,
    /** Turns it by hand, to this many radians. `where` is how far it really is. */
    turn: movement.turn,
    get where() {
      return turned.angle;
    },
    /** 0 to 1 on the canvas: the finger is a lamp. */
    press(x, y, down) {
      if (down) movement.lightFinger((x - 0.5) * view(), ((0.5 - y) * view() * height) / width);
      else movement.lightOff();
    },
    /** A film or a picture plays on the card. part, 0 to 1: it opens from the middle and the print falls away. */
    film(film, part = 0) {
      playing.film = film;
      playing.part = clamp(part, 0, 1);
    },
    /** Where the light is that is always on, in card widths from the middle: for photographs. */
    light: movement.moveLight,
    /** Straight to a pose, without the spring: for photographs, and when a card comes from somewhere else. */
    set: movement.set,
    dispose() {
      if (isGone) return;
      isGone = true;
      if (chip && !chip.lost && pictures) {
        for (const entry of Object.values(pictures)) returnTexture(chip, entry);
        filmTexture.dispose(chip.gl);
      }
      pictures = null;
    },
  };
}
