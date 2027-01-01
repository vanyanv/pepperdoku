// The light around an outfit: her outline and what shines on her, both very soft, in one small picture. Half of the light on the stage comes from it.
import { clamp } from '../lib/math.js';
import { makeDrawing } from '../lib/pictures.js';
import { blur } from './sheet-sums.js';

const WIDTH = 156,
  HEIGHT = 208,
  BIGGER = 1.3, // the light goes past her picture on all sides: this much larger than it
  EDGE = 0.1154; // so much of it on each side

/** For each dot: what shines there in red, green and blue, and her outline. low: her lowest dot, side: how far she reaches from the middle */
function measure(dots) {
  const count = WIDTH * HEIGHT,
    light = [0, 1, 2].map(() => new Float32Array(count)),
    outline = new Float32Array(count);
  let low = 0,
    side = 0;
  for (let i = 0; i < count; i++) {
    const cover = dots[i * 4 + 3] / 255;
    if (cover > 0.3) {
      low = Math.max(low, ((i / WIDTH) | 0) + 1);
      side = Math.max(side, Math.abs((i % WIDTH) + 0.5 - WIDTH / 2));
    }
    const color = [0, 1, 2].map(part => dots[i * 4 + part] / 255),
      most = Math.max(...color),
      colorful = clamp((most - Math.min(...color)) * 2.1 - 0.22, 0, 1),
      shine = cover * clamp(colorful * most * 1.25 - 0.35, 0, 1) ** 2;
    for (const part of [0, 1, 2]) light[part][i] = color[part] * shine;
    outline[i] = cover;
  }
  return { light, outline, low, side };
}

/**
 * pepper: her picture, cut out. pause: between two steps. In one go it took a slow phone 90 ms, right in the middle of the change.
 * @returns {Promise<[number, number, Uint8Array, number, number]>} width, height, the dots (light, and her outline as their cover),
 *   where her feet are, 0 to 1, and how much of the width she takes
 */
export async function softenOutfit(pepper, pause) {
  const size = [WIDTH, HEIGHT],
    [, pen] = makeDrawing(WIDTH, HEIGHT, true),
    part = 0.7692; // 1 / BIGGER
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(pepper, WIDTH * EDGE, HEIGHT * EDGE, WIDTH * part, HEIGHT * part);
  const { data } = pen.getImageData(0, 0, WIDTH, HEIGHT);
  await pause();
  const { light, outline, low, side } = measure(data),
    glows = [];
  for (const sheet of light) {
    await pause();
    const near = blur(sheet, size, 3),
      wide = blur(sheet, size, 11);
    glows.push(near.map((value, i) => value * 0.55 + wide[i] * 1.1));
  }
  await pause();
  const soft = blur(outline, size, 5),
    dots = new Uint8Array(soft.length * 4);
  for (let i = 0; i < soft.length; i++) {
    for (let j = 0; j < 3; j++) dots[i * 4 + j] = clamp(glows[j][i], 0, 1) * 255;
    dots[i * 4 + 3] = clamp(soft[i], 0, 1) * 255;
  }
  return [WIDTH, HEIGHT, dots, (low / HEIGHT - EDGE) * BIGGER, ((side * 2) / WIDTH) * BIGGER];
}
