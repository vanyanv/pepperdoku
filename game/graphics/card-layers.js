// What a card shows in its depth, made out of the pictures of the game: the picture laid out on it, what is behind her, and how near everything is.
// Counted in a worker (card-prep-worker.js), or on the page in small steps.
import { clamp, easeInOut } from '../lib/math.js';
import { loadPicture, makeDrawing } from '../lib/pictures.js';
import { PEPPER_HEAD } from './print-shapes.js';
import { fillGaps, spread } from './sheet-sums.js';

const SHEET = [200, 280], // the size of what is counted
  DOTS = SHEET[0] * SHEET[1],
  FAR = [500, 700], // of what is behind her: it is out of focus anyway
  SOLID = 250; // of 255: nothing shines through here

/** A picture at its place on the card: [x, y, width] of 1000 x 1400 units, always 3:4. dots: for each unit */
function put(pen, picture, [x, y, width], dots) {
  if (picture) pen.drawImage(picture, x * dots, y * dots, width * dots, ((width * 4) / 3) * dots);
}

/** room: the painting, or the place behind an outfit. her: cut out. near: how near everything is, or null */
async function loadAll(card, pics, depth) {
  const start = pics + (card.outfit ? 'o_' : '') + card.id,
    hasRoom = !card.outfit || card.step > 1,
    load = address => loadPicture(address, { asStored: true }),
    [room, her, near] = await Promise.all([
      hasRoom ? load(start + '-b.webp') : null, // a card without its picture is none: then the printed one stays
      card.cut ? load(start + '-f.webp') : null,
      load(depth + card.id + '.webp').catch(() => null),
    ]);
  return { room, her, near };
}

/** The picture laid out on the card, and the same without her. */
function layOut(card, { room, her }, place, herPlace) {
  const isWide = place[2] > 950 && card.place.length < 2,
    width = isWide ? 840 : 940,
    dots = width / 1000,
    [painting, pen] = makeDrawing(width, width * 1.4),
    [far, farPen] = makeDrawing(...FAR);
  pen.imageSmoothingQuality = 'high';
  if (!room) drawBackdrop(pen, card, dots);
  put(pen, room, place, dots);
  farPen.drawImage(painting, 0, 0, ...FAR);
  if (her && (!room || card.outfit)) {
    pen.save();
    pen.shadowColor = 'rgba(15,13,14,.5)';
    pen.shadowBlur = 26 * dots;
    pen.shadowOffsetY = 14 * dots;
    put(pen, her, herPlace, dots);
    pen.restore();
  } else put(pen, her, herPlace, dots);
  return { painting, far };
}

/** A small copy to count with: four values for each dot. */
function smallCopy(draw) {
  const [, pen] = makeDrawing(...SHEET, true);
  draw(pen, SHEET[0] / 1000);
  return pen.getImageData(0, 0, ...SHEET).data;
}

/** Where she is and where the near things are, 0 to 1, and how near everything is in both of her places. */
function measure({ her, near }, place, herPlace) {
  const nearHer = smallCopy((pen, dots) => put(pen, near, herPlace, dots)),
    nearRoom = her ? smallCopy((pen, dots) => put(pen, near, place, dots)) : nearHer,
    cover = her && smallCopy((pen, dots) => put(pen, her, herPlace, dots)),
    isHer = new Float32Array(DOTS),
    isNear = new Float32Array(DOTS);
  for (let i = 0; i < DOTS; i++) {
    if (her) {
      isHer[i] = cover[i * 4 + 3] / 255;
      isNear[i] = clamp((nearRoom[i * 4] / 255 - 0.42) / 0.14, 0, 1);
    } else isNear[i] = isHer[i] = near ? easeInOut(clamp((nearHer[i * 4] / 255 - 0.4) / 0.2, 0, 1)) : 0;
  }
  return { nearHer, nearRoom, isHer, isNear };
}

/** Two sheets of depth in one picture: red for her, green for what is behind her, and blue says which one counts. */
function drawSheets(front, behind, isHer) {
  const [sheets, pen] = makeDrawing(...SHEET),
    image = pen.createImageData(...SHEET);
  for (let i = 0; i < DOTS; i++) {
    image.data[i * 4] = (0.08 + 0.92 * front[i]) * 255;
    image.data[i * 4 + 1] = (0.08 + 0.92 * behind[i]) * 255;
    image.data[i * 4 + 2] = isHer[i] * 255;
    image.data[i * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  return sheets;
}

/** Each sheet is known only where nothing else is in front of it. The rest is filled from what is around it. */
async function makeSheets({ nearHer, nearRoom, isHer, isNear }, hasDepth, pause) {
  const inside = spread(isHer, SHEET, 1, false);
  await pause();
  const around = spread(isNear, SHEET, 2, true);
  await pause();
  const front = fillGaps(
    Float32Array.from({ length: DOTS }, (_, i) => clamp((nearHer[i * 4] / 255 - 0.56) / 0.44, 0, 1)),
    1,
    inside.map((value, i) => +(value > 0.9 && nearHer[i * 4 + 3] > SOLID)),
    ...SHEET,
  );
  await pause();
  const behind = hasDepth
    ? fillGaps(
        Float32Array.from({ length: DOTS }, (_, i) => Math.min(1, nearRoom[i * 4] / 255 / 0.44)),
        1,
        around.map((value, i) => +(value < 0.1 && nearRoom[i * 4 + 3] > SOLID)),
        ...SHEET,
      )
    : new Float32Array(DOTS).fill(0.3);
  await pause();
  return drawSheets(front, behind, isHer);
}

/** What is behind her in a painting where she isn't cut out: guessed from what is around her. */
async function paintBehindHer(painting, { nearRoom, isHer }, hasDepth, pause) {
  const dots = smallCopy(pen => pen.drawImage(painting, 0, 0, ...SHEET)),
    colors = new Float32Array(DOTS * 3);
  for (let i = 0; i < DOTS; i++) for (let j = 0; j < 3; j++) colors[i * 3 + j] = dots[i * 4 + j];
  const around = spread(isHer, SHEET, 2, true);
  await pause();
  const filled = fillGaps(
    colors,
    3,
    around.map((value, i) => +(value < 0.08 && (!hasDepth || nearRoom[i * 4 + 3] > SOLID))),
    ...SHEET,
  );
  await pause();
  const [canvas, pen] = makeDrawing(...SHEET),
    image = pen.createImageData(...SHEET);
  for (let i = 0; i < DOTS; i++) {
    for (let j = 0; j < 3; j++) image.data[i * 4 + j] = filled[i * 3 + j];
    image.data[i * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

function drawHer(her, place) {
  const [canvas, pen] = makeDrawing(...FAR);
  put(pen, her, place, FAR[0] / 1000);
  return canvas;
}

/**
 * card: from data/prints-painted.js. pics, depth: the folders. pause: between two steps, for when the page does it.
 * @returns {Promise<{ art, bg, low, hi }>} canvases: the picture laid out on the card, what is behind her, the sheets of depth, and she alone where she is cut out
 */
export async function makeLayers(card, pics, depth, pause) {
  const pictures = await loadAll(card, pics, depth),
    [place, herPlace = place] = card.place,
    hasDepth = !!pictures.near,
    { painting, far } = layOut(card, pictures, place, herPlace);
  await pause();
  const measured = measure(pictures, place, herPlace);
  await pause();
  const sheets = await makeSheets(measured, hasDepth, pause);
  await pause();
  const behind = pictures.her ? far : await paintBehindHer(painting, measured, hasDepth, pause);
  await pause();
  const her = pictures.her && drawHer(pictures.her, herPlace);
  for (const picture of Object.values(pictures)) picture?.close?.();
  return { art: painting, bg: behind, low: sheets, hi: her };
}

/** The plain outfits have no room: their own ink, with a pattern in it. */
function drawBackdrop(pen, card, dots) {
  pen.save();
  pen.scale(dots, dots);
  pen.fillStyle = card.ink;
  pen.fillRect(0, 0, 1000, 1400);
  pen.fillStyle = 'rgba(255,255,255,.26)';
  if (card.step) drawRays(pen);
  else drawHeads(pen);
  pen.restore();
}
function drawRays(pen) {
  pen.beginPath();
  for (let i = 0; i < 22; i++) {
    const from = (i / 22) * 6.2832,
      to = from + 0.1428;
    pen.moveTo(500, 600);
    pen.lineTo(500 + Math.sin(from) * 1500, 600 - Math.cos(from) * 1500);
    pen.lineTo(500 + Math.sin(to) * 1500, 600 - Math.cos(to) * 1500);
  }
  pen.fill();
}
function drawHeads(pen) {
  const head = new Path2D(PEPPER_HEAD);
  for (let row = 0; row < 10; row++)
    for (let i = 0; i < 7; i++) {
      pen.save();
      pen.translate(80 + i * 165 + (row % 2 ? 82 : 0), 70 + row * 142);
      pen.scale(0.52, 0.52);
      pen.fill(head);
      pen.restore();
    }
}
