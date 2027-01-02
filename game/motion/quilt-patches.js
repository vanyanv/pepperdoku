// The patches of the quilt as things of their own: exactly what #art and #lines show, without the prints. Read from the drawing, so every board style has its own.
// Each is a small drawing in its place on the board, so that the browser can move it by itself.
import { $$ } from '../lib/dom.js';
import { randomBetween } from '../lib/random.js';

const SQUARE = 40, // the size of a square in the drawing of the board
  EDGE = 4; // a line stands out so far over its patch

/** Reads one patch: its stripes of squares, as M(x) (y)h(width). Writes into `owners` whose squares they are. */
function readPatch(path, index, owners, n) {
  const shape = path.getAttribute('d'),
    size = n * SQUARE;
  let x = 0,
    y = 0,
    area = 0,
    left = size,
    top = size,
    right = 0,
    bottom = 0;
  for (const [, ...numbers] of shape.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
    const [startX, startY, width] = numbers.map(Number);
    x += (startX + width / 2) * width;
    y += (startY + SQUARE / 2) * width;
    area += width;
    left = Math.min(left, startX);
    top = Math.min(top, startY);
    right = Math.max(right, startX + width);
    bottom = Math.max(bottom, startY + SQUARE);
    for (let i = 0; i < width / SQUARE; i++) owners[(startY / SQUARE) * n + startX / SQUARE + i] = index;
  }
  x /= area;
  y /= area;
  return {
    color: path.getAttribute('fill'),
    shape,
    inside: '', // the thin lines
    outline: '',
    x, // its middle
    y,
    left: left - EDGE,
    top: top - EDGE,
    width: right - left + 2 * EDGE,
    height: bottom - top + 2 * EDGE,
    /** how far from the bottom of the board: the nearest come first */
    far: Math.hypot(x - size / 2, y - size) / size,
    /** it comes turned by this much */
    turn: (index % 2 ? 1 : -1) * randomBetween(0.2, 0.5),
  };
}

/** Every side of every square is a line, either in a patch or around it. */
function addLines(patches, owners, n) {
  for (let i = 0; i < n * n; i++) {
    const column = i % n,
      row = Math.floor(i / n),
      x = column * SQUARE,
      y = row * SQUARE,
      patch = patches[owners[i]],
      isSame = (dx, dy) => {
        const nextColumn = column + dx,
          nextRow = row + dy,
          isOnBoard = nextColumn >= 0 && nextRow >= 0 && nextColumn < n && nextRow < n;
        return isOnBoard && owners[nextRow * n + nextColumn] === owners[i];
      };
    patch[isSame(1, 0) ? 'inside' : 'outline'] += `M${x + SQUARE} ${y}v${SQUARE}`;
    patch[isSame(0, 1) ? 'inside' : 'outline'] += `M${x} ${y + SQUARE}h${SQUARE}`;
    if (!isSame(-1, 0)) patch.outline += `M${x} ${y}v${SQUARE}`;
    if (!isSame(0, -1)) patch.outline += `M${x} ${y}h${SQUARE}`;
  }
}
/** A sewn patch has its own round outline, which starts just inside it. */
function useRoundShapes(patches, owners, n, outlines) {
  for (const patch of patches) patch.shape = '';
  for (const outline of outlines.split('z').slice(1)) {
    const start = /M([\d.]+) ([\d.]+)/.exec(outline);
    if (!start) continue;
    const square = Math.floor(start[2] / SQUARE) * n + Math.floor(start[1] / SQUARE);
    patches[owners[square]].shape += outline + 'z';
  }
}

const copied = (element, ...names) => names.map(name => `${name}="${element.getAttribute(name)}"`).join(' ');
function patchHtml(patch, size, thin, thick) {
  const { left, top, width, height } = patch,
    percent = value => `${((value / size) * 100).toFixed(3)}%`,
    originX = (((patch.x - left) / width) * 100).toFixed(2),
    originY = (((patch.y - top) / height) * 100).toFixed(2),
    outline = thick
      ? `<path d="${patch.outline}" ${copied(thick, 'stroke', 'stroke-width')} stroke-linecap="square"/>`
      : '';
  return (
    `<svg viewBox="${left} ${top} ${width} ${height}" style="left:${percent(left)};top:${percent(top)};width:${percent(width)};height:${percent(height)};transform-origin:${originX}% ${originY}%">` +
    `<path d="${patch.shape}" fill="${patch.color}" fill-rule="evenodd"/>` +
    `<path d="${patch.inside}" ${copied(thin, 'stroke', 'stroke-opacity', 'stroke-width')}/>${outline}</svg>`
  );
}

/**
 * @param {number} n   squares in a row of the board that is drawn now
 * @returns {{ patches: { far: number, turn: number, height: number }[], element: HTMLElement }} the element has them in the same order, and is unseen
 */
export function cutPatches(n) {
  const [thin, thick] = $$('#lines>path'),
    owners = new Int8Array(n * n), // whose each square is
    isRound = !thick.getAttribute('stroke'),
    patches = $$('#art>path')
      .slice(0, n)
      .map((path, index) => readPatch(path, index, owners, n));
  addLines(patches, owners, n);
  if (isRound) useRoundShapes(patches, owners, n, thick.getAttribute('d'));
  const element = document.createElement('div');
  element.className = 'sew';
  element.style.visibility = 'hidden';
  element.innerHTML = patches.map(patch => patchHtml(patch, n * SQUARE, thin, isRound ? null : thick)).join('');
  return { patches, element };
}
