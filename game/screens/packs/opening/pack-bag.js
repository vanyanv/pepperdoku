// The pack as a soft foil bag: a fine net of triangles that the shader (pack-shaders.js) puffs up, tears open and rolls up.
import { buildProgram, makeTexture } from './pack-chip.js';
import { makePieces } from './pack-pieces.js';
import { BAG, FLYING_BAG } from './pack-shaders.js';

const ACROSS = 30,
  DOWN = 30,
  INDEXES = ACROSS * DOWN * 6,
  STRIP_ROWS = 151; // how much of a picture goes to the chip in one step

/** The program for the bag, alone, because the page gets a quiet moment after each step. */
export const buildBagProgram = gl => buildProgram(gl, ...BAG);

/** Sends the net to the chip: its points, and which three make a triangle. */
export function makeNet(gl, pointBuffer, indexBuffer) {
  const points = [],
    indexes = [];
  for (let down = 0; down <= DOWN; down++)
    for (let across = 0; across <= ACROSS; across++) points.push(across / ACROSS, down / DOWN);
  for (let down = 0; down < DOWN; down++)
    for (let across = 0; across < ACROSS; across++) {
      const at = down * (ACROSS + 1) + across,
        below = at + ACROSS + 1;
      indexes.push(at, at + 1, below, at + 1, below + 1, below);
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indexes), gl.STATIC_DRAW);
  return { pointBuffer, indexBuffer };
}

const matrix = new Float32Array(9); // the same one for every frame
/** Turned around its height (y), then its width (x), then like a wheel (z). */
function turnMatrix(x, y, z) {
  const cosY = Math.cos(y),
    sinY = Math.sin(y),
    cosX = Math.cos(x),
    sinX = Math.sin(x),
    cosZ = Math.cos(z),
    sinZ = Math.sin(z),
    leaned = [cosY, sinX * sinY, -cosX * sinY, 0, cosX, sinX, sinY, -sinX * cosY, cosX * cosY];
  for (let i = 0; i < 9; i += 3) {
    matrix[i] = cosZ * leaned[i] - sinZ * leaned[i + 1];
    matrix[i + 1] = sinZ * leaned[i] + cosZ * leaned[i + 1];
    matrix[i + 2] = leaned[i + 2];
  }
  return matrix;
}

/** screen: { width, height } in CSS pixels, kept up to date by pack-model.js */
export function makeBag(gl, { net, screen, ...usual }) {
  const sides = { front: null, back: null };
  let drawPieces = null,
    flying = null; // the program for a bag that flies

  function useNet(program) {
    gl.useProgram(program);
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, net.pointBuffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, net.indexBuffer);
    const place = gl.getAttribLocation(program, 'g');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  }

  function drawPart(inputs, side, isStrip, strength) {
    gl.bindTexture(gl.TEXTURE_2D, sides[side]);
    gl.uniform1f(inputs.uSide, side === 'front' ? 1 : -1);
    gl.uniform1f(inputs.uStrip, isStrip ? 1 : 0);
    gl.uniform1f(inputs.uFade, strength);
    gl.drawElements(gl.TRIANGLES, INDEXES, gl.UNSIGNED_SHORT, 0);
  }

  /**
   * bag: x y its middle, w h its size, rx ry rz how it is turned, front 0..1 how far the seam is open, dir 1 or -1 from which side,
   * open how wide it gapes, puff how full it is, hot and ink the light inside, fly [x, y, turn, 1] the torn off strip, stripA how much of that strip is still seen,
   * half: only the front, for when cards come out from behind it. flies: { glow: how much it shines from inside, hole: [x, y, 0..1] it falls in there, so far already }.
   * struck: it lies in pieces, { crack 0..1, glow, gone: seconds since it burst, hit: [x, y] }
   */
  function draw(bag, seconds) {
    if (bag.struck) return drawStruck(bag, seconds);
    const stripStrength = bag.stripA ?? 1,
      { program, inputs } = bag.flies ? flying : usual;
    useNet(program);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.uniform2f(inputs.uRes, screen.width, screen.height);
    gl.uniform2f(inputs.uAt, bag.x, bag.y);
    gl.uniform2f(inputs.uSize, bag.w, bag.h);
    gl.uniformMatrix3fv(inputs.uM, false, turnMatrix(bag.rx, bag.ry, bag.rz));
    gl.uniform1f(inputs.uFront, bag.front);
    gl.uniform1f(inputs.uDir, bag.dir);
    gl.uniform1f(inputs.uOpen, bag.open);
    gl.uniform1f(inputs.uPuff, bag.puff ?? 0.1);
    gl.uniform1f(inputs.uT, seconds);
    gl.uniform1f(inputs.uHot, bag.hot);
    gl.uniform3f(inputs.uInk, ...bag.ink);
    gl.uniform4f(inputs.uFly, ...(bag.fly || [0, 0, 0, 0]));
    if (bag.flies) {
      gl.uniform1f(inputs.uGlow, bag.flies.glow);
      gl.uniform3f(inputs.uHole, ...bag.flies.hole);
    }
    gl.activeTexture(gl.TEXTURE0);
    if (!bag.half) drawPart(inputs, 'back', false, 1);
    drawPart(inputs, 'front', false, 1);
    if (stripStrength > 0) {
      drawPart(inputs, 'back', true, stripStrength);
      drawPart(inputs, 'front', true, stripStrength);
    }
    gl.disable(gl.DEPTH_TEST);
  }

  function drawStruck(bag, seconds) {
    const how = { screen, seconds, matrix: turnMatrix(bag.rx, bag.ry, bag.rz) };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.activeTexture(gl.TEXTURE0);
    for (const [name, side] of [
      ['back', -1],
      ['front', 1],
    ]) {
      gl.bindTexture(gl.TEXTURE_2D, sides[name]);
      drawPieces(bag, side, how);
    }
    gl.disable(gl.DEPTH_TEST);
  }
  /** Before a bag may be struck. */
  const cut = () => {
    drawPieces ||= makePieces(gl);
  };

  /** Before a bag may fly. */
  const fuel = () => {
    flying ||= buildProgram(gl, ...FLYING_BAG);
  };

  function setSide(side, source) {
    const old = sides[side],
      texture = (sides[side] = makeTexture(gl, source));
    if (old) gl.deleteTexture(old);
    return texture;
  }

  async function sendInStrips(texture, { picture, width, height }, rest) {
    for (let y = 0; y < height; y += STRIP_ROWS) {
      const strip = await createImageBitmap(picture, 0, y, width, Math.min(STRIP_ROWS, height - y));
      await rest();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
      strip.close();
    }
  }

  /**
   * The pictures of both sides, sent to the chip a strip at a time (tools/rear.cjs makes the back). rest: a quiet moment, between two steps.
   * @returns {Promise<number>} width for height of the front
   */
  async function dress(front, back, rest = async () => {}) {
    for (const [side, picture] of [
      ['front', front],
      ['back', back],
    ]) {
      const { width, height } = picture;
      if (self.createImageBitmap)
        await sendInStrips(setSide(side, { width, height }), { picture, width, height }, rest);
      else {
        setSide(side, { picture });
        await rest();
      }
    }
    return front.width / front.height;
  }

  return { draw, dress, cut, fuel };
}
