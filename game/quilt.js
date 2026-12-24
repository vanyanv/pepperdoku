// The patchwork board: fabrics, seams and stitches, painted once per level.
export const FABRIC = ['#f7b32f', '#7fcbed', '#f57c6e', '#bfda4b', '#ab9df0', '#f1dcb8', '#4fc19b', '#f7aecb', '#5f8fd8', '#c08d5e', '#c45a94'];
export const shade = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

// Each fabric has its own print, so patches never depend on colour alone.
function print(i, u, bold) {
  const s = Math.max(8, Math.round(u)), cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d'), col = FABRIC[i];
  c.fillStyle = col; c.fillRect(0, 0, s, s);
  const a = shade(col, bold ? -0.36 : -0.13), b = shade(col, bold ? 0.6 : 0.28); c.fillStyle = a; c.strokeStyle = a; c.lineWidth = s * 0.1;
  const dot = (x, y, r) => { c.beginPath(); c.arc(x * s, y * s, r * s, 0, 7); c.fill(); };
  switch (i) {
    case 0: dot(.25, .25, .12); dot(.75, .75, .12); break;
    case 1: c.beginPath(); for (const k of [-1, 0, 1]) { c.moveTo(k * s, s); c.lineTo(k * s + s, 0); } c.stroke(); break;
    case 2: c.globalAlpha = .5; c.fillRect(0, 0, s / 2, s); c.fillRect(0, 0, s, s / 2); break;
    case 3: c.fillRect(s * .44, s * .28, s * .12, s * .44); c.fillRect(s * .28, s * .44, s * .44, s * .12); break;
    case 4: c.fillStyle = b; c.beginPath(); for (let k = 0; k < 10; k++) { const r = (k % 2 ? .1 : .25) * s, q = k * Math.PI / 5 - Math.PI / 2; c.lineTo(s / 2 + Math.cos(q) * r, s / 2 + Math.sin(q) * r); } c.fill(); break;
    case 5: c.fillRect(0, s * .2, s, s * .09); c.fillRect(0, s * .7, s, s * .09); break;
    case 6: c.beginPath(); c.moveTo(0, s * .7); c.lineTo(s * .5, s * .3); c.lineTo(s, s * .7); c.stroke(); break;
    case 7: for (let k = 0; k < 5; k++) dot(.5 + Math.cos(k * 1.257) * .17, .5 + Math.sin(k * 1.257) * .17, .1); c.fillStyle = b; dot(.5, .5, .08); break;
    case 8: c.globalAlpha = .55; c.fillRect(s * .3, 0, s * .22, s); c.fillRect(0, s * .3, s, s * .22); c.fillStyle = b; c.fillRect(s * .78, 0, s * .06, s); c.fillRect(0, s * .78, s, s * .06); break;
    case 9: c.lineWidth = s * .07; c.beginPath(); c.moveTo(0, 0); c.lineTo(s, s); c.moveTo(s, 0); c.lineTo(0, s); c.stroke(); break;
    case 10: c.fillStyle = b; c.beginPath(); c.moveTo(s * .5, s * .22); c.lineTo(s * .78, s * .5); c.lineTo(s * .5, s * .78); c.lineTo(s * .22, s * .5); c.fill(); break; // only on 11x11 boards
  }
  return cv;
}
// Boundary loops of a patch, walked with the inside on the right.
function loops(n, r, id) {
  const has = (y, x) => y >= 0 && x >= 0 && y < n && x < n && r[y * n + x] === id, out = new Map(), key = (x, y) => y * 64 + x;
  const add = (x, y, X, Y) => { const k = key(x, y); (out.get(k) || out.set(k, []).get(k)).push([X, Y]); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (has(y, x)) {
    if (!has(y - 1, x)) add(x, y, x + 1, y); if (!has(y, x + 1)) add(x + 1, y, x + 1, y + 1);
    if (!has(y + 1, x)) add(x + 1, y + 1, x, y + 1); if (!has(y, x - 1)) add(x, y + 1, x, y);
  }
  const res = [];
  for (const [k0] of out) while (out.get(k0).length) {
    let x = k0 % 64, y = k0 / 64 | 0, dx = 0, dy = 0; const pts = [];
    do {
      const list = out.get(key(x, y)); let j = 0;
      if (list.length > 1 && (dx || dy)) j = Math.max(0, list.findIndex(([X, Y]) => X - x === -dy && Y - y === dx)); // hug the right-hand turn
      const [X, Y] = list.splice(j, 1)[0], nx = X - x, ny = Y - y;
      if (nx !== dx || ny !== dy) pts.push([x, y, dx, dy, nx, ny]);
      dx = nx; dy = ny; x = X; y = Y;
    } while (key(x, y) !== k0);
    if (pts[0][4] === dx && pts[0][5] === dy) pts.shift(); else { pts[0][2] = dx; pts[0][3] = dy; }
    res.push(pts);
  }
  return res;
}
function trace(c, pts, u, inset, rad) {
  const p = pts.map(([x, y, a, b, d, e]) => [x * u + inset * (-b - e), y * u + inset * (a + d)]), m = p.length;
  const q = [(p[m - 1][0] + p[0][0]) / 2, (p[m - 1][1] + p[0][1]) / 2];
  c.moveTo(q[0], q[1]); for (let i = 0; i < m; i++) { const nx = p[(i + 1) % m]; c.arcTo(p[i][0], p[i][1], (p[i][0] + nx[0]) / 2, (p[i][1] + nx[1]) / 2, rad); } c.closePath();
}
export function paintQuilt(n, r, px, style = 'plain') {
  const plain = style === 'plain', bold = style === 'bold';
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'), u = px / n;
  c.fillStyle = '#3d2433'; c.fillRect(0, 0, px, px);
  const ids = [...new Set(r)].sort();
  ids.forEach((id, i) => {
    const L = loops(n, r, id), f = i; c.save();
    c.beginPath(); for (const l of L) trace(c, l, u, u * 0.022, u * 0.17);
    c.fillStyle = plain ? FABRIC[f] : c.createPattern(print(f, u / (bold ? 2 : 3), bold), 'repeat'); c.fill('evenodd'); c.clip('evenodd');
    for (let k = 0; k < n * n; k++) if (!plain && r[k] === id) { // padded squares
      const x = (k % n) * u, y = (k / n | 0) * u, g = c.createRadialGradient(x + u * .42, y + u * .36, u * .1, x + u / 2, y + u / 2, u * .78);
      g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,20,50,.26)'); c.fillStyle = g; c.fillRect(x, y, u, u);
    }
    c.strokeStyle = plain ? 'rgba(60,20,50,.28)' : 'rgba(60,20,50,.2)'; c.lineWidth = Math.max(1, u * .02); c.beginPath();
    for (let k = 1; k < n; k++) { c.moveTo(k * u, 0); c.lineTo(k * u, px); c.moveTo(0, k * u); c.lineTo(px, k * u); } c.stroke();
    if (plain) { c.restore(); return; }
    c.beginPath(); for (const l of L) trace(c, l, u, u * .1, u * .12);
    c.strokeStyle = 'rgba(255,250,232,.92)'; c.lineWidth = Math.max(1.5, u * .034); c.setLineDash([u * .105, u * .085]); c.lineCap = 'round'; c.stroke(); c.restore();
  });
  return cv;
}
