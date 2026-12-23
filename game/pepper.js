// Pepper, drawn and animated entirely in code. Units: her head is about 100 wide.
const FUR = '#17121a', FUR2 = '#241b22', RIM = '#54413f', BROWN = '#3b2a2b', LIME = '#dcea52', LIME2 = '#93b82f';
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

// A furry blob: tufts sweep outward, longer where `len(angle)` says so.
function fluff(c, x, y, rx, ry, n, depth, spin = 0, len = null) {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU + spin, b = a - (TAU / n) * 0.5;
    const k = depth * (len ? len(b) : 1) * (i % 3 === 0 ? 1.25 : 0.85);
    const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
    if (!i) c.moveTo(px, py);
    else {
      const q = b + (TAU / n) * 0.18;
      c.quadraticCurveTo(x + Math.cos(b - 0.05) * (rx + k * 0.5), y + Math.sin(b - 0.05) * (ry + k * 0.5), x + Math.cos(q) * (rx + k), y + Math.sin(q) * (ry + k));
      c.quadraticCurveTo(x + Math.cos(q) * (rx + k * 0.2), y + Math.sin(q) * (ry + k * 0.2), px, py);
    }
  }
  c.closePath();
}
function furFill(c, y0, y1) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, FUR2); g.addColorStop(0.5, FUR);
  c.fillStyle = g; c.fill();
  c.strokeStyle = RIM; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke();
}
function ear(c, side, tw) {
  c.save(); c.translate(side * 27, -26); c.rotate(side * (0.12 + tw));
  c.beginPath(); c.moveTo(-21, 14); c.quadraticCurveTo(-17, -22, side * 5 - 2, -49); c.quadraticCurveTo(side * 5, -53, side * 5 + 3, -48); c.quadraticCurveTo(20, -20, 21, 14); c.closePath();
  furFill(c, -50, 14);
  c.beginPath(); c.moveTo(-10, 8); c.quadraticCurveTo(-8, -14, side * 5, -36); c.quadraticCurveTo(12, -12, 11, 8); c.closePath();
  c.fillStyle = '#5b3840'; c.fill();
  c.strokeStyle = FUR; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-9, 8); c.lineTo(-1, -14); c.moveTo(0, 9); c.lineTo(3, -9); c.stroke();
  c.restore();
}
/* o: lookX, lookY (-1..1), lid 0 open..1 shut, pupil 0 slit..1 huge, happy, grump, blep 0..1, open 0..1 (mouth), earL, earR */
export function drawHead(c, o = {}) {
  const lx = (o.lookX || 0) * 5, ly = (o.lookY || 0) * 4;
  ear(c, -1, o.earL || 0); ear(c, 1, o.earR || 0);
  fluff(c, 0, 0, 50, 40, 22, 7, 0.1, a => { const s = Math.abs(Math.cos(a)); return (Math.sin(a) > -0.2 ? 0.5 + s * 1.3 : 0.25); });
  furFill(c, -42, 44);
  c.strokeStyle = BROWN; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath();
  for (const s of [-1, 1]) { c.moveTo(s * 5, -34); c.lineTo(s * 4, -25); c.moveTo(s * 13, -32); c.lineTo(s * 10, -24); c.moveTo(s * 40, 12); c.lineTo(s * 47, 17); c.moveTo(s * 37, 20); c.lineTo(s * 43, 26); }
  c.stroke();
  // eyes
  for (const s of [-1, 1]) {
    c.save(); c.translate(s * 22 + lx * 0.35, -2 + ly * 0.35);
    if (o.happy) {
      c.strokeStyle = LIME; c.lineWidth = 5.5; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 6, 12, Math.PI * 1.13, Math.PI * 1.87); c.stroke();
    } else if ((o.lid || 0) > 0.93) {
      c.strokeStyle = LIME2; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.arc(0, -5, 12, Math.PI * 0.18, Math.PI * 0.82); c.stroke();
    } else {
      c.rotate(s * 0.12);
      const lid = Math.max(o.lid || 0, o.grump ? 0.36 : 0);
      c.beginPath(); c.ellipse(0, 0, 16, 14.5, 0, 0, TAU); c.fillStyle = '#0c090d'; c.fill();
      c.beginPath(); c.ellipse(0, 0, 14, 12.6, 0, 0, TAU); c.save(); c.clip();
      const g = c.createRadialGradient(0, 4, 1, 0, 0, 15); g.addColorStop(0, '#f0f77a'); g.addColorStop(0.55, LIME); g.addColorStop(1, LIME2);
      c.fillStyle = g; c.fillRect(-16, -16, 32, 32);
      const p = o.pupil == null ? 0.45 : o.pupil;
      c.fillStyle = '#0a070b'; c.beginPath(); c.ellipse(lx * 0.9, ly * 0.9, lerp(2.6, 10.5, p), lerp(10.5, 11.2, p), 0, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(lx * 0.6 - 4.5, ly * 0.5 - 5, 3.3, 0, TAU); c.arc(lx * 0.6 + 4, ly * 0.5 + 4, 1.5, 0, TAU); c.fill();
      c.fillStyle = FUR; const h = lid * 26;
      if (o.grump) { c.save(); c.rotate(s * 0.34); c.fillRect(-22, -26, 44, 14 + h); c.restore(); }
      else { c.beginPath(); c.moveTo(-18, -20); c.lineTo(18, -20); c.lineTo(18, -14 + h); c.quadraticCurveTo(0, -17 + h, -18, -14 + h); c.fill(); }
      c.restore();
    }
    c.restore();
  }
  // muzzle
  c.save(); c.translate(lx * 0.5, ly * 0.5);
  c.fillStyle = '#7b5558'; c.beginPath(); c.moveTo(-5.5, 13); c.quadraticCurveTo(0, 10.5, 5.5, 13); c.quadraticCurveTo(3, 19, 0, 19); c.quadraticCurveTo(-3, 19, -5.5, 13); c.fill();
  const open = o.open || 0;
  if (open > 0.05) { c.fillStyle = '#4c1420'; c.beginPath(); c.ellipse(0, 24 + open * 3, 8, 2 + open * 8, 0, 0, TAU); c.fill(); c.fillStyle = '#f48a9b'; c.beginPath(); c.ellipse(0, 27 + open * 6, 5.5, 1 + open * 4, 0, 0, TAU); c.fill(); }
  else {
    if (o.blep) { c.fillStyle = '#f48a9b'; c.beginPath(); c.moveTo(-4.4, 23); c.lineTo(-4.4, 23 + 7 * o.blep); c.arc(0, 23 + 7 * o.blep, 4.4, Math.PI, 0, true); c.lineTo(4.4, 23); c.fill(); c.strokeStyle = '#d3667a'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 24); c.lineTo(0, 23 + 7 * o.blep); c.stroke(); }
    c.strokeStyle = '#76585a'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 19); c.lineTo(0, 22);
    if (o.grump) { c.moveTo(-8, 26); c.quadraticCurveTo(0, 20, 8, 26); } else { c.moveTo(-9, 21.5); c.quadraticCurveTo(-5, 26, 0, 22); c.quadraticCurveTo(5, 26, 9, 21.5); }
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,244,226,.62)'; c.lineWidth = 1.1; c.beginPath();
  for (const s of [-1, 1]) for (let i = -1; i < 2; i++) { c.moveTo(s * 15, 18 + i * 3); c.quadraticCurveTo(s * 38, 14 + i * 7, s * 62, 17 + i * 11); }
  c.stroke(); c.restore();
}
function paw(c, x, y, r = 12, toes = true) {
  c.beginPath(); c.ellipse(x, y, r, r * 0.86, 0, 0, TAU); furFill(c, y - r, y + r);
  if (toes) { c.strokeStyle = RIM; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x - r * 0.3, y + r * 0.2); c.lineTo(x - r * 0.3, y + r * 0.72); c.moveTo(x + r * 0.3, y + r * 0.2); c.lineTo(x + r * 0.3, y + r * 0.72); c.stroke(); }
}
function beans(c, x, y, r) {
  c.beginPath(); c.ellipse(x, y, r, r, 0, 0, TAU); furFill(c, y - r, y + r);
  c.fillStyle = '#8a5b63'; c.beginPath(); c.ellipse(x, y + r * 0.22, r * 0.42, r * 0.34, 0, 0, TAU);
  for (const k of [-0.5, 0, 0.5]) { c.moveTo(x + k * r, y); c.ellipse(x + k * r, y - r * (k ? 0.32 : 0.5), r * 0.17, r * 0.2, 0, 0, TAU); } c.fill();
}
// A plume of tail along a chain of points
function tail(c, pts) {
  const n = pts.length, R = pts.map((_, i) => { const t = i / (n - 1); return (9 + Math.sin(Math.min(1, t * 1.08) * Math.PI * 0.86) * 13) * (t > 0.93 ? 0.8 : 1); });
  const tufts = s => { // one side at a time, so the two sides never cancel out
    c.beginPath();
    for (let i = 2; i < n - 1; i++) {
      const [x, y] = pts[i], [ox, oy] = pts[i - 1], a = Math.atan2(y - oy, x - ox), r = R[i], p = (b, k) => [x + Math.cos(a + s * b) * k, y + Math.sin(a + s * b) * k];
      c.moveTo(...p(1.8, r)); c.quadraticCurveTo(...p(1.15, r + 5), ...p(0.72, r + 9)); c.quadraticCurveTo(...p(0.6, r + 1), ...p(0.35, r * 0.7)); c.lineTo(x, y); c.closePath();
    }
  };
  c.lineCap = c.lineJoin = 'round';
  for (const pass of [1, 0]) {
    c.fillStyle = c.strokeStyle = pass ? RIM : FUR; const o = pass ? 1.5 : 0;
    for (const s of [-1, 1]) { tufts(s); c.fill(); if (pass) { c.lineWidth = 3; c.stroke(); } }
    c.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = pts[i]; c.moveTo(x + R[i] + o, y); c.arc(x, y, R[i] + o, 0, TAU); } c.fill();
    for (let i = 1; i < n; i++) { c.lineWidth = (R[i] + R[i - 1]) * 0.98 + o * 2; c.beginPath(); c.moveTo(...pts[i - 1]); c.lineTo(...pts[i]); c.stroke(); }
  }
}
export const POSES = ['sit', 'blep', 'sleepy', 'curl', 'flop', 'stare', 'loaf', 'stretch', 'peek', 'wave'];
// One Pepper for a board square, in a 140 x 140 box centred on 0,0. mood: '', 'blink', 'happy'
export function drawPose(c, pose, mood = '') {
  const face = { pupil: 0.55, lid: mood === 'blink' ? 1 : 0, happy: mood === 'happy' };
  c.save();
  c.fillStyle = 'rgba(30,12,30,.2)'; c.beginPath(); c.ellipse(0, 57, 52, 9, 0, 0, TAU); c.fill();
  if (pose === 'curl') {
    fluff(c, 0, 14, 53, 40, 24, 7, 0.3); furFill(c, -30, 56);
    c.save(); c.translate(-10, 6); c.rotate(-0.22); c.scale(0.86, 0.86); drawHead(c, { ...face, lid: mood === 'happy' ? 0 : 1 }); c.restore();
    tail(c, Array.from({ length: 11 }, (_, i) => { const a = 0.15 + i * 0.235; return [6 + Math.cos(a) * 44, 14 + Math.sin(a) * 31]; }));
  } else if (pose === 'flop') {
    fluff(c, 14, 20, 48, 34, 22, 7, 0.2); furFill(c, -14, 56);
    beans(c, 42, -14, 13); beans(c, 14, -24, 13);
    c.save(); c.translate(-20, 20); c.rotate(Math.PI - 0.5); c.scale(0.8, 0.8); drawHead(c, { ...face, happy: face.happy || mood !== 'blink', }); c.restore();
  } else if (pose === 'loaf' || pose === 'sleepy') {
    tail(c, Array.from({ length: 9 }, (_, i) => [46 + Math.sin(i * 0.4) * 10, 42 - i * 7]));
    fluff(c, 0, 26, 56, 32, 24, 6, 0.1); furFill(c, -6, 60);
    c.save(); c.translate(0, -2); c.scale(0.98, 0.98); drawHead(c, { ...face, lid: mood === 'blink' ? 1 : pose === 'sleepy' ? 0.55 : 0.1 }); c.restore();
  } else if (pose === 'stretch') {
    fluff(c, 14, 16, 44, 30, 22, 7, 0.1); furFill(c, -16, 48);
    tail(c, Array.from({ length: 10 }, (_, i) => [42 + i * 1.5 - i * i * 0.16, 14 - i * 8]));
    paw(c, -40, 50, 13); paw(c, -10, 52, 13);
    c.save(); c.translate(-16, 14); c.scale(0.86, 0.86); drawHead(c, { ...face, pupil: 0.95 }); c.restore();
  } else if (pose === 'peek') {
    fluff(c, 0, 48, 54, 20, 22, 7); furFill(c, 26, 66);
    c.save(); c.translate(0, 8); c.scale(1.08, 1.08); drawHead(c, { ...face, pupil: 1, lookY: -0.6 }); c.restore();
    paw(c, -33, 54, 14); paw(c, 33, 54, 14);
  } else {
    tail(c, Array.from({ length: 10 }, (_, i) => [(pose === 'stare' ? -1 : 1) * (30 + Math.sin(i * 0.36) * 24), 48 - i * 7.5]));
    fluff(c, 0, 28, 38, 32, 20, 7, 0.1); furFill(c, -6, 62);
    paw(c, -14, 54, 12);
    if (pose !== 'wave') paw(c, 14, 54, 12);
    c.save(); c.translate(0, -10); drawHead(c, { ...face, blep: pose === 'blep' ? 1 : 0, grump: pose === 'stare' && !mood }); c.restore();
    if (pose === 'wave') beans(c, 46, 6, 14);
  }
  c.restore();
}
// Side-on gallop, facing right, about 170 wide. p = stride phase in radians
export function drawRun(c, p) {
  const bob = Math.sin(p * 2) * 5, st = Math.sin(p);
  c.save(); c.translate(0, bob); c.rotate(st * 0.07);
  tail(c, Array.from({ length: 11 }, (_, i) => [-52 - i * 8, -4 - i * 2.4 + Math.sin(p - i * 0.5) * i * 1.3]));
  c.strokeStyle = FUR; c.lineWidth = 15; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [x, o] of [[-42, 0], [-32, 0.5], [30, Math.PI], [40, Math.PI + 0.5]]) { const s = Math.sin(p + o); c.beginPath(); c.moveTo(x, 10); c.quadraticCurveTo(x + s * 14, 28, x + s * 40, 40 - Math.max(0, Math.cos(p + o)) * 16); c.stroke(); }
  fluff(c, 0, 0, 60 + st * 7, 27 - st * 3, 24, 7, p * 0.02); furFill(c, -30, 30);
  c.translate(64 + st * 5, -20); c.scale(0.72, 0.72); drawHead(c, { pupil: 1, lookX: 0.8, open: 0.35, earL: -0.3, earR: 0.3 });
  c.restore();
}

// The live Pepper who lounges on the edge of the quilt.
