// A bag that was struck by lightning: cut into pieces once, which hold together while the cracks grow between them, and fly off when it bursts.
// The shaders are in pack-shaders.js. Everything is measured from 0 to 1 across and down the bag.
import { buildProgram } from './pack-chip.js';
import { PIECE_COLORS, PIECE_POINTS } from './pack-shaders.js';
import { random } from './opening-movement.js';

const ACROSS = 7,
  DOWN = 11,
  SHIFTED = 0.42, // how far a piece's middle may be from where it would be in a neat grid, in squares of the grid
  INNER = 0.55, // each piece has a second ring of points, so that it can be as round as the bag
  SHAPE = [1.77, 3.13], // of the bag the lengths in the shaders come from
  NUMBERS = 9, // for each point, see INPUTS
  /* what the chip gets for each point: [name in the shader, how many numbers] */
  INPUTS = [
    ['g', 2],
    ['c', 2],
    ['r', 4],
    ['e1', 1],
  ];

/** What is left of a shape on the side of the line that belongs to `middle` and not to `other`. */
function cutOff(shape, middle, other) {
  const across = other[0] - middle[0],
    down = other[1] - middle[1],
    limit = (other[0] ** 2 + other[1] ** 2 - middle[0] ** 2 - middle[1] ** 2) / 2,
    beyond = ([x, y]) => x * across + y * down - limit,
    left = [];
  shape.forEach((from, i) => {
    const to = shape[(i + 1) % shape.length],
      a = beyond(from),
      b = beyond(to);
    if (a <= 0) left.push(from);
    if (a < 0 !== b < 0) left.push(from.map((value, k) => value + ((to[k] - value) * a) / (a - b)));
  });
  return left;
}

/** Every piece is what lies nearer to its middle than to all others. Gives the points of their triangles. */
function cutPieces() {
  const [width, height] = SHAPE,
    middles = [],
    points = [];
  for (let down = 0; down < DOWN; down++)
    for (let across = 0; across < ACROSS; across++)
      middles.push([
        ((across + 0.5 + random(SHIFTED, -SHIFTED)) / ACROSS) * width,
        ((down + 0.5 + random(SHIFTED, -SHIFTED)) / DOWN) * height,
      ]);
  for (const middle of middles) {
    const dice = [random(), random(), random(), random()],
      put = ([x, y], toEdge) =>
        points.push(x / width, y / height, middle[0] / width, middle[1] / height, ...dice, toEdge);
    let shape = [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ];
    for (const other of middles) if (other !== middle) shape = cutOff(shape, middle, other);
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length],
        inner = corner => middle.map((value, k) => value + (corner[k] - value) * INNER),
        cross = (b[0] - a[0]) * (a[1] - middle[1]) - (a[0] - middle[0]) * (b[1] - a[1]),
        far = Math.abs(cross) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1),
        ring = far * (1 - INNER);
      put(middle, far);
      put(inner(a), ring);
      put(inner(b), ring);
      put(inner(a), ring);
      put(a, 0);
      put(b, 0);
      put(inner(a), ring);
      put(b, 0);
      put(inner(b), ring);
    });
  }
  return new Float32Array(points);
}

/** Gets the chip ready. Gives draw(bag, side, { screen, matrix, seconds }): one side of it, with its picture bound already. */
export function makePieces(gl) {
  const { program, inputs } = buildProgram(gl, PIECE_POINTS, PIECE_COLORS),
    points = cutPieces(),
    buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);

  function usePoints() {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
    let from = 0;
    for (const [name, size] of INPUTS) {
      const place = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, NUMBERS * 4, from * 4);
      from += size;
    }
  }

  return function draw(bag, side, { screen, matrix, seconds }) {
    const { crack, glow, gone, hit } = bag.struck;
    usePoints();
    gl.uniform2f(inputs.uRes, screen.width, screen.height);
    gl.uniform2f(inputs.uAt, bag.x, bag.y);
    gl.uniform2f(inputs.uSize, bag.w, bag.h);
    gl.uniform2f(inputs.uHit, ...hit);
    gl.uniformMatrix3fv(inputs.uM, false, matrix);
    gl.uniform1f(inputs.uSide, side);
    gl.uniform1f(inputs.uPuff, bag.puff);
    gl.uniform1f(inputs.uT, seconds);
    gl.uniform1f(inputs.uCrack, crack);
    gl.uniform1f(inputs.uGlow, glow);
    gl.uniform1f(inputs.uGone, gone);
    gl.uniform1f(inputs.uFade, 1 - (bag.fade || 0));
    gl.uniform3f(inputs.uInk, ...bag.ink);
    gl.drawArrays(gl.TRIANGLES, 0, points.length / NUMBERS);
  };
}
