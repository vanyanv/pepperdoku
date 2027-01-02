// What every card in the hand has in common, whatever it is made of: it leans after the finger and turns over, the finger is a lamp, a film can play on it, and it is
// drawn by the one chip of all cards and copied onto a canvas of its own. foil-card.js and layered-card.js say how theirs look.
// Nothing is drawn by itself: whoever shows the card asks for each frame.
import { lessMotion } from '../lib/less-motion.js';
import { clamp } from '../lib/math.js';
import { cardChip } from './card-chip.js';
import { createCardMovement } from './card-movement.js';
import { createSharpness } from './card-sharpness.js';
import { createFilmTexture, returnTexture, takeTexture } from './card-textures.js';
import { bindTexture } from './webgl-programs.js';

const EYE = 3.4, // how far away one looks at the card, in card widths
  FILM_SLOT = 7; // a look has up to seven pictures before it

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

/**
 * canvas: where the card is shown. It is larger than the card: room is the part of it that the card takes, the rest is for corners that lean out and the shadow.
 * card: how it is made, from data/prints-*.js. still: it never sways.
 * look: how it is drawn, {
 *   pictures(chip)   its textures: name -> [address or any name, kind, how to make it], see takeTexture
 *   slots(isBack)    the names of the pictures in slot 0 and after it
 *   prepare(chip)    may give a promise: until then nothing is drawn
 *   program(chip)    { program, uniforms }
 *   move(seconds)    once a frame, if it has something of its own that moves
 *   lean(x, y), touch(x, y, isDown)   if it answers to how it is held, -1 to 1, and to a finger, in card widths from the middle
 *   send(gl, uniforms, frame)   everything that is not the same for all cards
 * }
 * ready gives false when it can't be drawn, and then nothing else of it may be used but dispose.
 */
export function mountOnCanvas(canvas, card, look, { still = false, room = 0.86 } = {}) {
  const pen = canvas.getContext('2d'),
    isCalm = () => still || lessMotion(),
    movement = createCardMovement(isCalm),
    sharpness = createSharpness(),
    filmTexture = createFilmTexture(FILM_SLOT),
    { lean, turned, lamp } = movement,
    matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1],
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
    for (const [name, [address, kind, make]] of Object.entries(look.pictures(chip)))
      pictures[name] = takeTexture(chip, address, kind, make);
    await Promise.all([look.prepare?.(chip), ...Object.values(pictures).map(entry => entry.done)]);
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
    look.move?.(seconds);
    draw(part);
  }

  function bindPictures(gl, back) {
    look
      .slots(back)
      .forEach((name, slot) => bindTexture(gl, slot, pictures[name] ? pictures[name].texture : chip.empty));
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
      { program, uniforms } = look.program(chip),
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
    look.send(gl, uniforms, frame);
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
    tilt(x, y) {
      movement.tilt(x, y);
      look.lean?.(x || 0, y || 0);
    },
    /** Turns it over, or to the side asked for: true is the back. */
    flip: movement.flip,
    /** Turns it by hand, to this many radians. `where` is how far it really is. */
    turn: movement.turn,
    get where() {
      return turned.angle;
    },
    /** 0 to 1 on the canvas: the finger is a lamp. */
    press(x, y, down) {
      const across = (x - 0.5) * view(),
        up = ((0.5 - y) * view() * height) / width;
      if (down) movement.lightFinger(across, up);
      else movement.lightOff();
      look.touch?.(across, up, down);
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
