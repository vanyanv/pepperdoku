// The graphics chip that draws the living Pepper: its canvas, and the pictures it holds.
// The chip can take everything back at any time, on iPhones whenever the app was away. So it is asked before every use.
import { createPepperProgram } from './pepper-shader.js';
import { sky } from './sky-canvas.js';

const PICTURES = 3, // it holds so many at most, 8 MB each
  PATIENCE = 3000, // ms a lost chip has to come back by itself
  pictures = new Map(), // the address of a picture -> its texture, the one used last at the end
  broken = new Set(); // pictures it couldn't take: they stay plain
let canvas = null,
  gl = null,
  places = null, // where the values of the program go. Null while there is nothing to draw with
  lostAt = 0,
  lives = 3, // a lost one is replaced so many times
  onLost = () => {},
  onBack = () => {};

function build() {
  places = null;
  pictures.clear();
  if (!gl || gl.isContextLost()) return false;
  const made = createPepperProgram(gl);
  if (made.problem && !gl.isContextLost()) {
    lives = 0;
    console.warn(made.problem);
  }
  places = made.places || null;
  return !!places;
}

/**
 * Chrome gives a context even when its own processor would do the drawing: then every frame has to be fetched back by the page itself, 8 ms of a 16 ms
 * frame and more. So the chip is asked by name.
 */
function isProcessor(context) {
  const info = context.getExtension('WEBGL_debug_renderer_info'),
    name = context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER);
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(name));
}
/** Without a chip she keeps her plain picture. window.pdSoft draws her with the processor all the same, for tests. */
function contextOf(element) {
  try {
    const context = element.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      failIfMajorPerformanceCaveat: !globalThis.pdSoft,
    });
    return context && !globalThis.pdSoft && isProcessor(context) ? null : context;
  } catch {
    return null;
  }
}
function createCanvas() {
  canvas?.remove();
  const mine = Object.assign(document.createElement('canvas'), { className: 'rig' });
  canvas = mine;
  lostAt = 0;
  mine.addEventListener('webglcontextlost', event => {
    event.preventDefault(); // otherwise it never comes back
    if (mine !== canvas) return;
    lostAt = performance.now();
    places = null;
    pictures.clear();
    onLost();
  });
  mine.addEventListener('webglcontextrestored', () => {
    if (mine !== canvas) return;
    lostAt = 0;
    if (build()) onBack();
  });
  gl = contextOf(mine);
}

function createTexture(image, isFlat) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !isFlat);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let failed;
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    failed = gl.getError();
  } catch {
    failed = true;
  }
  if (!failed) return texture;
  gl.deleteTexture(texture);
  return null;
}

/** All there is to do with the chip. A picture is named by its address. */
export const chip = {
  get canvas() {
    return canvas;
  },
  /** lost: the chip is gone for now. back: it is there again, and empty. */
  listen(lost, back) {
    onLost = lost;
    onBack = back;
  },
  /** Is there a chip to draw with? It is set up at the first question, and a lost one that doesn't come back is replaced. */
  isReady() {
    if (places && !gl.isContextLost()) return true;
    if (lives < 1 || (lostAt && performance.now() - lostAt < PATIENCE)) return false;
    lives--;
    createCanvas();
    if (!gl) {
      lives = 0;
      return false;
    }
    sky.hasChip = build();
    return sky.hasChip;
  },
  has: picture => pictures.has(picture),
  isBroken: picture => broken.has(picture),
  /** This one is used now, so it is the last to be thrown out. */
  use(picture) {
    const texture = pictures.get(picture);
    pictures.delete(picture);
    pictures.set(picture, texture);
  },
  /** Hands a picture to the chip. isFlat: its colors are multiplied with its opacity already. inUse: the one that must not be thrown out for it. */
  upload(picture, image, isFlat, inUse) {
    while (gl.getError() && !gl.isContextLost()); // errors of before don't count
    const texture = createTexture(image, isFlat);
    if (!texture) {
      if (!gl.isContextLost()) broken.add(picture);
      return false;
    }
    pictures.set(picture, texture);
    for (const [other, old] of pictures) {
      if (pictures.size <= PICTURES) break;
      if (other === picture || other === inUse) continue;
      pictures.delete(other);
      gl.deleteTexture(old);
    }
    return true;
  },
  /** Draws it, width by height dots. values: for the program, each a list of numbers. False when that can't be. */
  draw(picture, width, height, values) {
    const texture = pictures.get(picture);
    if (!texture || !places) return false;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const name in values) {
      const numbers = values[name];
      gl[`uniform${numbers.length}f`](places[name], ...numbers);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  },
};
