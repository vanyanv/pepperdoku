// The pack in your hand, and everything that flies: one see-through canvas over the cards, drawn by the graphics chip.
// The pack is a soft foil bag (pack-bag.js). It leans and turns with the finger, its light runs over it, and its seam opens exactly as far as the finger has gone.
import { releaseChip } from '../../../lib/webgl.js';
import { buildShapeProgram, makeFlyingShapes, makePointStore } from './flying-shapes.js';
import { buildBagProgram, makeBag, makeNet } from './pack-bag.js';

const MOST_DOTS = 2; // for each CSS pixel

/**
 * Gets the chip ready. Every frame: begin, then sack for the bag, then flat for the shapes.
 * pace: who says how sharp to draw (graphics/draw-pace.js). rest: a quiet moment, between two steps, so the page behind never stops for all of it at once.
 * @returns {Promise<object|null>} null when there is no graphics chip to draw with
 */
export async function stage(canvas, pace, rest = async () => {}) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  await rest();
  const bagProgram = buildBagProgram(gl);
  await rest();
  const shapeProgram = buildShapeProgram(gl);
  await rest();
  const screen = { width: 1, height: 1 },
    net = makeNet(gl, gl.createBuffer(), gl.createBuffer()),
    store = makePointStore(gl, gl.createBuffer()),
    bag = makeBag(gl, { ...bagProgram, net, screen }),
    shapes = await makeFlyingShapes(gl, { ...shapeProgram, store, screen, rest });
  return {
    bits: shapes.bits,
    bit: shapes.bit,
    burst: shapes.burst,
    put: shapes.put,
    run: shapes.run,
    flat: shapes.draw,
    sack: bag.draw,
    dress: bag.dress,
    cut: bag.cut,
    fuel: bag.fuel,
    /** In CSS pixels. Changing the canvas itself is slow, so that only happens when it has to. */
    size(width, height) {
      screen.width = width;
      screen.height = height;
      const dots = Math.min(pace.dots('fx'), MOST_DOTS),
        across = Math.round(width * dots),
        down = Math.round(height * dots);
      if (canvas.width !== across || canvas.height !== down) {
        canvas.width = across;
        canvas.height = down;
      }
    },
    begin() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
    free: () => releaseChip(gl),
  };
}
