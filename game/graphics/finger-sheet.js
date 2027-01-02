// A small picture that a card of finger-card.js paints itself while somebody plays with it: fog that was wiped away, prints in the dust, lights.
import { makeDrawing } from '../lib/pictures.js';
import { bindTexture } from './webgl-programs.js';

/** color: what it is filled with at first. hasCopies: with smaller copies of itself, for a look that reads it out of focus. Say `isNew = true` after painting on it. */
export function createSheet(width, height, color, { hasCopies = false } = {}) {
  const [canvas, pen] = makeDrawing(width, height);
  pen.fillStyle = color;
  pen.fillRect(0, 0, width, height);
  return {
    canvas,
    pen,
    isNew: true,
    send(gl, slot, texture) {
      if (!this.isNew) return;
      this.isNew = false;
      bindTexture(gl, slot, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      if (hasCopies) gl.generateMipmap(gl.TEXTURE_2D);
    },
  };
}
