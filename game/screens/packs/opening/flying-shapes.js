// Everything that flies in the opening: sparks, snow, paws, light. All of it is flat shapes from one sheet, sent to the graphics chip in one go.
import { buildProgram, makeTexture } from './pack-chip.js';
import { drawShapeSheet } from './flying-shape-sheet.js';
import { SHAPE_COLORS, SHAPE_POINTS } from './pack-shaders.js';
import { random } from './opening-movement.js';

const MOST_POINTS = 3600, // in one go: six for each shape
  MOST_BITS = 320,
  NUMBERS = 9, // for each point, see INPUTS
  BYTES = NUMBERS * 4;
/* what the chip gets for each point: [name in the shader, how many numbers, from which byte on] */
const INPUTS = [
  ['p', 2, 0],
  ['q', 2, 8],
  ['c', 4, 16],
  ['m', 1, 32],
];
/* two triangles */
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, -1],
  [1, 1],
  [-1, 1],
];
/* a coin is always gold and always tumbles */
const COIN = { c: [1, 0.78, 0.26], add: 0, flip: 5 };

/** The program for flat shapes, alone, because the page gets a quiet moment after each step. */
export const buildShapeProgram = gl => buildProgram(gl, SHAPE_POINTS, SHAPE_COLORS);

/**
 * screen: { width, height } in CSS pixels, kept up to date by pack-model.js. points: a buffer on the chip, see makePointStore.
 * rest: a quiet moment, between two steps.
 */
export async function makeFlyingShapes(gl, { program, inputs, store, screen, rest }) {
  const attributes = {},
    { sheet, places } = await drawShapeSheet(rest),
    texture = makeTexture(gl, { picture: sheet }),
    { buffer, points } = store,
    bits = [];
  let count = 0;
  await rest();

  function send() {
    if (!count) return;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, points.subarray(0, count * NUMBERS));
    gl.drawArrays(gl.TRIANGLES, 0, count);
    count = 0;
  }

  /** One shape: its middle, size, turn, color, how strong it is, and light: 1 adds light, 0 covers */
  function put(shape, x, y, width, height, turn, color, strength, light) {
    if (count > MOST_POINTS - CORNERS.length) send();
    const place = places[shape],
      cos = Math.cos(turn),
      sin = Math.sin(turn),
      halfWidth = width / 2,
      halfHeight = height / 2;
    for (const [right, down] of CORNERS) {
      const at = count++ * NUMBERS;
      points[at] = x + right * halfWidth * cos - down * halfHeight * sin;
      points[at + 1] = y + right * halfWidth * sin + down * halfHeight * cos;
      points[at + 2] = place[right < 0 ? 0 : 2];
      points[at + 3] = place[down < 0 ? 1 : 3];
      points[at + 4] = color[0];
      points[at + 5] = color[1];
      points[at + 6] = color[2];
      points[at + 7] = strength;
      points[at + 8] = light;
    }
  }

  /**
   * One thing that flies by itself. All but k, x and y may be left out:
   * vx vy speed, g pull down, d drag, r turn, vr speed of the turn, s size, q height for its width, life in seconds, age (below 0: it waits),
   * c color, a strength, add 1 = light, flip: how fast it tumbles, sw: how far it sways, grow: how much larger it gets, tilt: for a beam, which does not turn
   */
  function bit(shape, x, y, how = {}) {
    if (bits.length > MOST_BITS) bits.shift();
    bits.push({
      k: shape,
      x,
      y,
      vx: 0,
      vy: 0,
      g: 0,
      d: 0.6,
      r: random(6.3),
      vr: random(4, -4),
      s: 14,
      q: 1,
      life: 1,
      age: 0,
      c: [1, 1, 1],
      a: 1,
      add: 0,
      flip: 0,
      sw: 0,
      grow: 0,
      ...how,
      ...(shape === 'coin' && COIN),
    });
  }

  /**
   * Many at once. shape: one or a list. speed: of the fastest. dir and spread: where they go, all around without them. sz: how large,
   * col: one color or a list, box: how far from the middle they start. The rest goes to bit.
   */
  function burst(shape, x, y, many, speed, { dir, spread = 1, sz = 14, col, box = [12, 12], ...how } = {}) {
    for (let i = 0; i < many; i++) {
      const angle = dir != null ? dir + random(0.5, -0.5) * spread : random(6.283),
        fast = speed * random(1.15, 0.2);
      bit(
        Array.isArray(shape) ? shape[i % shape.length] : shape,
        x + random(box[0], -box[0]),
        y + random(box[1], -box[1]),
        {
          vx: Math.cos(angle) * fast,
          vy: Math.sin(angle) * fast,
          life: random(1.3, 0.6),
          ...how,
          s: sz * random(1.3, 0.4),
          c: col ? (Array.isArray(col[0]) ? col[i % col.length] : col) : [1, 1, 1],
        },
      );
    }
  }

  function putBit(b) {
    const gone = b.age / b.life,
      size = b.s * (1 + b.grow * gone);
    put(
      b.k,
      b.x,
      b.y,
      size,
      size * b.q * (b.flip ? Math.cos(b.age * b.flip + b.r) * 0.9 + 0.1 : 1),
      b.k === 'beam' ? b.tilt || 0 : b.r,
      b.c,
      b.a * Math.min(1, (1 - gone) * 3) * Math.min(1, b.age * 14),
      b.add,
    );
  }

  /** Moves everything on by so many seconds, and draws it. Only inside of draw. */
  function run(seconds) {
    for (let i = bits.length; i--;) {
      const b = bits[i];
      b.age += seconds;
      if (b.age > b.life || (b.y > screen.height + 90 && b.vy > 0)) {
        bits.splice(i, 1);
        continue;
      }
      if (b.age < 0) continue;
      const kept = Math.exp(-b.d * seconds);
      b.vx *= kept;
      b.vy = b.vy * kept + b.g * seconds;
      b.x += (b.vx + (b.sw ? Math.sin(b.age * 2.4 + b.r) * b.sw : 0)) * seconds;
      b.y += b.vy * seconds;
      b.r += b.vr * seconds;
      putBit(b);
    }
  }

  /** Flat shapes can only be drawn in here. */
  function draw(putAll) {
    gl.useProgram(program);
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [name, size, from] of INPUTS) {
      const place = (attributes[name] ??= gl.getAttribLocation(program, name));
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, BYTES, from);
    }
    gl.uniform2f(inputs.s, screen.width, screen.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    putAll();
    send();
  }

  return { bits, bit, burst, put, run, draw };
}

/** Room for the points, here and on the chip. */
export function makePointStore(gl, buffer) {
  const points = new Float32Array(MOST_POINTS * NUMBERS);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW);
  return { buffer, points };
}
