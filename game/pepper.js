// The painted Peppers on the board, all in one picture: ten poses with open eyes, the same ten with closed eyes, then the
// two strides of her run. tools/board-art.py puts it together. One tile covers 1.24 squares of the board.
const T = 240, TAU = Math.PI * 2; let sheet = null; // decoded and ready to draw, or null
export const POSES = ['sit', 'blep', 'sleepy', 'curl', 'flop', 'stare', 'loaf', 'stretch', 'peek', 'wave'];
/** Resolves once she can be drawn. A failed load is tried again when the connection is back. */
export const painted = new Promise(done => {
  const load = () => {
    const i = new Image(); i.onload = async () => { try { sheet = await createImageBitmap(i); } catch { sheet = i; } done(); }; // a bitmap stays decoded, so no draw ever waits for it
    i.onerror = () => addEventListener('online', load, { once: true }); i.src = 'art/board.webp';
  };
  load();
});

/** Pepper in one square of the board, with the square's middle at 0,0 and `u` its size in pixels. */
export function drawPose(c, pose, mood, u) {
  if (!sheet) return; const i = POSES.indexOf(pose), w = u * 1.24;
  c.fillStyle = 'rgba(30,12,30,.2)'; c.beginPath(); c.ellipse(0, u * .45, u * .38, u * .055, 0, 0, TAU); c.fill();
  let s = sheet, x = i % 5 * T, y = ((i / 5 | 0) + (mood || pose === 'curl' ? 2 : 0)) * T, z = T;
  for (; z > w * 2; z /= 2) { const h = document.createElement('canvas'); h.width = h.height = z / 2; h.getContext('2d').drawImage(s, x, y, z, z, 0, 0, z / 2, z / 2); s = h; x = y = 0; } // halving keeps her sharp on small squares
  c.imageSmoothingQuality = 'high'; c.drawImage(s, x, y, z, z, -w / 2, -w / 2, w, w);
}
/** Side-on gallop, facing right, about 200 wide. p = stride phase in radians. */
export function drawRun(c, p) {
  if (!sheet) return; const st = Math.sin(p), far = st > 0;
  c.save(); c.translate(0, Math.sin(p * 2) * 5); c.rotate(st * .06); c.drawImage(sheet, far ? 0 : T * 2.5, T * 4, T * 2.5, T, -150, -65, 325, 130); c.restore();
}
