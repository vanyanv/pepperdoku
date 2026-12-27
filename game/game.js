import { answerText, colOf, nextStep, generate, solve } from './logic.js';
import { drawPose, drawRun, painted, POSES } from './pepper.js';
import { FABRIC, paintQuilt } from './quilt.js';
import { audio } from './audio.js';
import { cellOf, nextTurn, turned } from './turn.js';
import { createAccount } from './account.js';
import { levelPoints, penalty, worth } from './points.js';
import { createCards } from './cardbook.js';
import { createJoin } from './join.js';
import { createStats } from './stats.js';
import { NEWS, news, putAway, since } from './news.js';
import { freshPurse } from './purse.js';
import { endHello, welcome } from './hello.js';
import { native } from './native.js'; // the iPhone app; asleep on the website
import { createCenter } from './center.js';

const VERSION = '1.21.0'; // shown in Settings; CHANGELOG.md says what each one brought

if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); }; // older iPhones
const $ = id => document.getElementById(id), now = () => performance.now(), TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
// Smoothness first: when frames run late the board is drawn with fewer pixels and particles, and big loops become stills.
let slow = navigator.deviceMemory <= 2 ? 1 : 0, late = 0, frames = 0;
const dpr = () => Math.min([2.5, 1.75, 1.25][slow], devicePixelRatio || 1);
function pace(ms) { // called for every moving frame
  late += ms; if (++frames < 45) return; const mean = late / frames; late = frames = 0;
  if (mean > 19 && slow < 2) { slow++; setTimeout(function calmDown() { if (drag || raf) return setTimeout(calmDown, 200); layout(); }, 200); }
}
const clock = ms => { const s = Math.floor(ms / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- saved progress (this browser only) ---------- */
const KEY = 'pepperdoku1';
const fresh = () => ({ seen: '', age: { ok: false, under: 0 }, join: { lvl: false, rare: 0, day: '' }, lvl: 0, stars: {}, best: {}, daily: {}, endless: { n: 8, tier: 2, won: 0 }, rush: { best: 0, runs: 0 }, rushed: 0, fast: {}, cards: { seed: '', from: -1, keys: '', log: '', fav: '', at: 0 }, ...freshPurse(), set: { sound: true, music: false, buzz: true, fill: false, prints: false, bold: false, clock: true, offered: false, nap: false, napAt: 19, rated: '', center: { on: false, who: '', done: [], points: 0, rush: 0 } }, naps: 0, hints: 5, finds: 5, cur: {}, late: {}, dealt: {}, me: { key: '', name: '' }, post: {}, wins: {}, first: {}, parked: {}, held: {}, blocked: [], acct: { on: false, email: '', rev: 0, dirty: false, points: 0, levels: 0, rank: 0, days: 0, best: 0, asks: 0, pals: -1, near: false, how: { perfect: 0, one: 0, more: 0 }, had: -1, hadF: -1, sent: {} } });
let S = fresh();
// Anything damaged or from an older version falls back to its default, field by field.
const merge = (d, o) => { const out = { ...d }; if (o && typeof o === 'object') for (const k in d) { const a = d[k], b = o[k]; if (typeof a === 'number') { if (Number.isFinite(b) && b >= 0) out[k] = b; } else if (typeof a === 'boolean' || typeof a === 'string') { if (typeof b === typeof a) out[k] = b; } else if (Array.isArray(a)) { if (Array.isArray(b)) out[k] = b.filter(v => typeof v === 'string').slice(-500); } else if (b && typeof b === 'object' && !Array.isArray(b)) out[k] = Object.keys(a).length ? merge(a, b) : b; } return out; };
let disk = null; // what this tab last read or wrote; anything else there came from another tab
function load() { S = fresh(); try { disk = localStorage.getItem(KEY); S = merge(S, JSON.parse(disk)); } catch { } S.lvl = Math.floor(S.lvl); const e = S.endless, d = fresh().endless; if (![6, 7, 8, 9, 10].includes(e.n)) e.n = d.n; if (![2, 3, 4].includes(e.tier)) e.tier = d.tier; }
load();
const center = createCenter({ native, $, audio, saveNow, state: () => S, cards: () => cards.count(), points: () => people.on() ? S.acct.points : 0, busy: () => screen === 'game' && !over() }); // Game Center
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(saveNow, 150); };
function saveNow() {
  clearTimeout(saveT); stash();
  try { const there = localStorage.getItem(KEY); if (there !== null && there !== disk) return adopt(); const s = JSON.stringify(S); localStorage.setItem(KEY, s); disk = s; native.saved(); center.look(); return true; } catch { return false; }
}
// Two tabs must not overwrite each other, or treats and hints spent in one would come back in the other. The last one used wins.
function adopt(why) { const had = G; clearTimeout(saveT); letGo(); clockOn = false; G = null; load(); document.querySelectorAll('dialog[open]').forEach(d => d.close('ok')); home(); if (why || had) toast(why || 'PepperDoku was used in another tab, so this one caught up.', 4500); }
addEventListener('storage', e => { if (e.key === KEY && e.newValue !== null && e.newValue !== disk) adopt(); });
addEventListener('pagehide', saveNow);

const buzz = p => { if (!S.set.buzz) return; if (native.app) return void native.buzz(p); if (navigator.vibrate) try { navigator.vibrate(p); } catch { } };
const say = t => { $('say').textContent = t; };

/* ---------- levels ---------- */
let L = null;
let loading = null;
const ready = () => L ? Promise.resolve(true) : loading ??= fetch('levels.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { L = j; return true; }).catch(() => false).finally(() => { loading = null; });
ready();
// Levels past the first file come in packs, fetched when they are close. "levels/" holds PACKS files of 500.
const PACKS = 30, PACK = 500, packs = new Map(), total = () => L ? L.journey.length + PACKS * PACK : 0, packOf = i => Math.floor((i - L.journey.length) / PACK);
const pack = k => { if (!packs.has(k)) packs.set(k, fetch('levels/' + k + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { packs.delete(k); throw e; })); return packs.get(k); };
async function level(i) {
  if (i >= total()) return makeQuilt({ n: 9 + i % 2, tier: 4, seed: 'journey' + i });
  const soon = packOf(i + 60); if (soon >= 0 && soon < PACKS) pack(soon).catch(() => { }); // the next pack is stored before it is needed, so playing offline carries on
  if (i < L.journey.length) return L.journey[i];
  const v = (await pack(packOf(i)))[(i - L.journey.length) % PACK], n = Math.floor(Math.sqrt(v.length)); return { n, r: v.slice(0, n * n), s: v.slice(n * n), t: 4 };
}
// Every change of screen moves this on, so a slow puzzle never drags the player back.
let nav = 0;
const leave = () => { nav++; toast(''); petting.stop(); putAway(); endHello(); };
let toastT = 0;
function toast(t, ms = 2600) { clearTimeout(toastT); const e = $('toast'); e.textContent = t || ''; e.hidden = !t; if (t) { say(t); if (ms) toastT = setTimeout(() => { e.hidden = true; }, ms); } }
async function fetched(make) { // resolves to the level, or null if it failed or the player moved on
  const my = ++nav, busy = setTimeout(() => { if (my === nav) toast('Stitching a quilt…', 0); }, 250); let lv = null, ok = false;
  try { ok = await ready(); if (ok) lv = await make(); } catch { ok = false; }
  clearTimeout(busy); if (my !== nav) return null; toast(ok && lv ? '' : 'The puzzles did not load. Check your connection and tap again.', 5000); return lv;
}
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNo = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const dailyLevel = k => { const len = L.daily.length; return L.daily[(((dayNo(k) - dayNo('2026-01-05')) % len) + len) % len]; }; // a Monday, the easiest day
async function dailyOf(k) { // the server's dailies are kept once dealt, so a started day also plays offline
  if (!people.dealt(k)) return dailyLevel(k); let d = S.dealt[k];
  if (!d) { const { n, r, t, trail } = await people.deal(k); d = S.dealt[k] = { n, r, t }; const old = Object.keys(S.dealt).sort(); if (old.length > 40) delete S.dealt[old[0]]; save(); d = { ...d, trail }; }
  return { ...d, s: solve(d.n, d.r) };
}
// A day already begun, on another phone or before this one was erased, goes on from the guesses the server has heard.
function heard({ n, s, trail }) {
  if (!trail?.length) return null; let miss = 0, hints = 0, finds = 0, used = { hints: 0, finds: 0 };
  for (const [, k, c] of trail) if (k === 'h') { hints++; used.hints++; } else if (k === 'f') { finds++; used.finds++; } else if (colOf(s, c / n | 0) !== c % n && ++miss % 3 === 0) used = { hints: 0, finds: 0 };
  const losses = miss / 3 | 0; return { st: '0'.repeat(n * n), log: trail, ms: trail.at(-1)[0], treats: 3 - miss % 3, losses, turn: losses ? nextTurn(0, n) : 0, hints, finds, used };
}
function streak() { let k = dayNo(dayKey()), c = 0; const has = n => S.daily[new Date(n * 864e5).toISOString().slice(0, 10)]; if (!has(k)) k--; while (has(k)) { c++; k--; } return c; }
let worker = null, asked = 0; const waiting = new Map();
function makeQuilt(opts) {
  return new Promise(res => {
    const slow = () => setTimeout(() => res(generate(opts)), 20), id = ++asked;
    try {
      if (!worker) {
        worker = new Worker('gen.js', { type: 'module' });
        worker.onmessage = e => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); if (w) w.res(e.data.lv); };
        worker.onerror = () => { worker = null; const all = [...waiting.values()]; waiting.clear(); all.forEach(w => w.slow()); };
      }
      waiting.set(id, { res, slow }); worker.postMessage({ id, opts });
    } catch { waiting.delete(id); slow(); }
  });
}

/* ---------- the board ---------- */
const cv = $('board'), cx = cv.getContext('2d');
let settled = null, inked = null, crossOk = null, crossBad = null, paw = null, pen = false;
const MAYBE = 4; // a pencilled paw print: a note to yourself, never checked
let G = null, size = 0, pad = 0, u = 0, quilt = null, frame = null, sprites = new Map(), cur = -1, showCur = false;
let parts = [], floats = [], raf = 0, liveUntil = 0;

function layout() {
  const land = innerWidth > innerHeight && innerHeight <= 560, st = getComputedStyle($('game')), px = k => parseFloat(st[k]) || 0;
  const H = innerHeight - px('paddingTop') - px('paddingBottom') + 18, W = Math.min(innerWidth, 560);
  let b, h, p = 0;
  if (land) { const w = innerWidth - px('paddingLeft') - px('paddingRight') - 10; b = Math.min(H - 18, w - 168); p = Math.min(310, w - b); h = Math.min(120, H - 18 - (p < 290 ? 278 : 190)); if (h < 44) h = 0; }
  else { h = Math.max(74, Math.min(W * .47, H * .2)); b = Math.min(W - 16, H - 220 - h); h = Math.min(b * .481, H - 250 - b); } // the paw prints take their room from the cat, never from the board
  $('game').classList.toggle('tight', land && p < 290);
  document.documentElement.style.setProperty('--p', Math.floor(p) + 'px');
  // Pepper lies on a cream shelf that joins the board, with her front paws over the edge.
  const cat = Math.min((land ? p : b) * .86, h / .453), paws = cat * .107, shelf = land ? paws : Math.max(4, paws - b * .03);
  for (const [k, v] of [['b', b], ['cat', cat], ['h', h ? cat * .346 + shelf : 0], ['shelf', shelf], ['drop', shelf - paws]]) document.documentElement.style.setProperty('--' + k, Math.floor(v) + 'px');
  const d = dpr(); size = Math.round(b * d); cv.width = cv.height = size; pad = Math.round(size * .032);
  if (G) dress();
}
const fabric = () => S.set.bold ? 'bold' : S.set.prints ? 'print' : 'plain';
function dress() { // paint everything that never changes during a level
  const n = G.n, inner = size - pad * 2; u = inner / n; quilt = paintQuilt(n, G.r, inner, fabric());
  frame = document.createElement('canvas'); frame.width = frame.height = size; const c = frame.getContext('2d');
  c.fillStyle = '#fff6e0'; c.beginPath(); c.roundRect(0, 0, size, size, pad * 1.7); c.fill();
  c.strokeStyle = '#dc2f45'; c.lineWidth = Math.max(1.5, pad * .13); c.setLineDash([pad * .55, pad * .42]); c.lineCap = 'round'; c.beginPath(); c.roundRect(pad * .42, pad * .42, size - pad * .84, size - pad * .84, pad * 1.3); c.stroke();
  c.save(); c.beginPath(); c.roundRect(pad, pad, inner, inner, pad * .7); c.clip(); c.drawImage(quilt, pad, pad); c.restore();
  settled = document.createElement('canvas'); settled.width = settled.height = size; settled.getContext('2d').drawImage(frame, 0, 0); inked = new Uint8Array(n * n);
  crossOk = stitch('#fffaf0'); crossBad = stitch('#dc2f45'); paw = print(); sprites = new Map(); warmSprites(); wake();
}
function stitch(col) {
  const s = document.createElement('canvas'), w = s.width = s.height = Math.ceil(u * .56), c = s.getContext('2d'), m = w / 2, r = u * .17; c.lineCap = 'round'; c.lineWidth = u * .095;
  for (const [o, k] of [[u * .012, col === '#dc2f45' ? '#fff6e0' : 'rgba(36,18,31,.78)'], [0, col]]) { c.lineWidth = u * (k === col ? .085 : .16); c.strokeStyle = k; c.beginPath(); c.moveTo(m - r, m - r + o); c.lineTo(m + r, m + r + o); c.moveTo(m + r, m - r + o); c.lineTo(m - r, m + r + o); c.stroke(); } return s;
}
function print() {
  const s = document.createElement('canvas'), w = s.width = s.height = Math.ceil(u * .62), c = s.getContext('2d'); c.translate(w / 2, w / 2 + u * .03); c.scale(u / 100, u / 100);
  const pads = () => { c.beginPath(); for (const [x, y, a, b, q] of [[0, 9, 14, 11, 0], [-17, -5, 5.5, 7.5, -.4], [-6.5, -15, 5.5, 8, -.1], [6.5, -15, 5.5, 8, .1], [17, -5, 5.5, 7.5, .4]]) { c.moveTo(x + a * Math.cos(q), y + a * Math.sin(q)); c.ellipse(x, y, a, b, q, 0, TAU); } };
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(36,18,31,.8)'; c.lineWidth = 7; pads(); c.stroke(); c.fillStyle = '#fffaf0'; pads(); c.fill(); return s;
}
// Crosses that have finished moving are baked into one picture, so a frame only draws what moves.
function bake(t) {
  const c = settled.getContext('2d'), n = G.n;
  for (let i = 0; i < n * n; i++) { const w = G.st[i] === MAYBE ? 3 : G.st[i] === 1 && t - G.at[i] >= 130 ? (G.bad[i] ? 2 : 1) : 0; if (w === inked[i]) continue; const x = Math.floor(pad + (i % n) * u), y = Math.floor(pad + (i / n | 0) * u), e = Math.ceil(u); if (inked[i]) c.drawImage(frame, x, y, e, e, x, y, e, e); inked[i] = w; if (w) { const s = [crossOk, crossBad, paw][w - 1], [X, Y] = mid(i); c.drawImage(s, Math.round(X - s.width / 2), Math.round(Y - s.width / 2)); } }
}
function sprite(pose, mood) {
  const k = pose + mood; let s = sprites.get(k); if (s) return s;
  s = document.createElement('canvas'); s.width = s.height = Math.ceil(u * 1.24); const c = s.getContext('2d');
  c.translate(s.width / 2, s.width / 2); drawPose(c, pose, mood, u); sprites.set(k, s); return s;
}
// Draw every pose ahead of time in small slices, so the first Pepper lands without a hitch.
function warmSprites() { const m = sprites, jobs = G.pose.flatMap(p => ['happy', ''].map(q => [p, q])); jobs.push(['stare', '']); (function next() { if (sprites !== m || !G) return; const j = jobs.shift(); if (j) { sprite(...j); setTimeout(next, 24); } })(); }
painted.then(() => { if (G && frame) { sprites = new Map(); warmSprites(); wake(); } });
const mid = i => [pad + (i % G.n + .5) * u, pad + ((i / G.n | 0) + .5) * u];
const wake = (ms = 0) => { liveUntil = Math.max(liveUntil, now() + ms); if (!raf) raf = requestAnimationFrame(paint); };
const back = t => { const q = t - 1; return 1 + q * q * (2.7 * q + 1.7); };

function paint(t) {
  raf = 0; if (!G || !frame) return; t = Math.max(t, now()); const c = cx, n = G.n; let live = t < liveUntil;
  const shake = G.shake > t && !calm.matches ? Math.sin(t / 14) * u * .07 * ((G.shake - t) / 300) : 0;
  bake(t); c.setTransform(1, 0, 0, 1, shake, 0); c.drawImage(settled, 0, 0);
  const H = G.hint;
  if (H) { // dim everything except the squares that explain the step
    c.fillStyle = 'rgba(30,12,34,.5)'; for (let i = 0; i < n * n; i++) if (!H.on.has(i)) c.fillRect(pad + (i % n) * u, pad + (i / n | 0) * u, u + .5, u + .5);
    live = true; const p = .5 + Math.sin(t / 170) * .5; c.lineWidth = u * .07; c.strokeStyle = '#fff'; c.fillStyle = `rgba(255,255,255,${.2 + p * .25})`;
    for (const i of H.cells) { const e = u * (.06 + p * .05); c.beginPath(); c.roundRect(pad + (i % n) * u + e, pad + (i / n | 0) * u + e, u - e * 2, u - e * 2, u * .2); c.fill(); c.stroke(); }
  }
  // cross-stitches still on the move
  for (let i = 0; i < n * n; i++) if (!inked[i] && (G.st[i] === 1 || G.fade[i] > t)) {
    live = true; let k = 1; if (G.st[i] !== 1) k = (G.fade[i] - t) / 90; else { const a = (t - G.at[i]) / 130; if (a < 0) continue; k = back(Math.min(1, a)); }
    if (k <= 0) continue; const [x, y] = mid(i), s = G.bad[i] ? crossBad : crossOk, w = s.width * k; c.drawImage(s, x - w / 2, y - w / 2, w, w);
  }
  if (showCur && cur >= 0) { c.strokeStyle = '#24121f'; c.lineWidth = u * .07; c.beginPath(); c.roundRect(pad + (cur % n) * u + u * .05, pad + (cur / n | 0) * u + u * .05, u * .9, u * .9, u * .18); c.stroke(); }
  // Peppers
  for (let i = 0; i < n * n; i++) if (G.st[i] === 2) {
    const [x, y] = mid(i), a = (t - G.at[i]) / 1000, row = i / n | 0; let sx = 1, sy = 1, dy = 0, mood = '';
    if (!calm.matches) {
      if (a < .1) { const q = a / .1, z = 1.75 - .75 * q * q; sx = sy = z; dy = -u * .5 * (1 - q * q); live = true; }
      else if (a < .75) { const q = Math.exp(-(a - .1) * 8) * Math.cos((a - .1) * 27) * .3; sx = 1 + q; sy = 1 - q; live = true; }
    }
    if (G.won) { mood = 'happy'; const w = (t - G.won) / 1000 - row * .055; if (w > 0 && w < 1.4 && !calm.matches) { const h = Math.abs(Math.sin(w * 6.4)) * Math.exp(-w * 1.3); dy = -u * (row ? .42 : .03) * h; sy *= 1 + h * .12; sx *= 1 - h * .1; live = true; } }
    else if (a < .7 || G.blink === i) mood = 'happy';
    const s = sprite(G.pose[row], mood), w = s.width; c.save(); c.translate(x, y + dy + u * .4); c.scale(sx, sy); c.drawImage(s, -w / 2, -w / 2 - u * .4); c.restore();
  }
  if (G.oops && t < G.oops.t + 620) { // a wrong guess: she lands, shakes her head, and leaves
    live = true; const q = (t - G.oops.t) / 620, [x, y] = mid(G.oops.i), s = sprite('stare', ''), w = s.width; c.save(); c.globalAlpha = q > .75 ? (1 - q) * 4 : 1; c.translate(x + (q > .7 ? (q - .7) * u * 3 : 0), y - (q > .7 ? Math.sin((q - .7) * 9) * u * .5 : 0)); c.rotate(Math.sin(q * 34) * .17 * (1 - q)); const z = q < .14 ? 1.6 - q * 4.3 : 1; c.scale(z, z); c.drawImage(s, -w / 2, -w / 2); c.restore();
  }
  if (parts.length) { live = true; const dt = Math.min(.04, (t - (paint.t > t - 100 ? paint.t : t - 16)) / 1000); parts = parts.filter(p => (p.a += dt) < p.l); for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= .97; c.globalAlpha = Math.min(1, (p.l - p.a) * 5); c.fillStyle = p.c; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * p.q, p.a * p.s, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  if (floats.length) { live = true; floats = floats.filter(f => t - f.t < 900); for (const f of floats) { const q = (t - f.t) / 900; c.globalAlpha = q > .6 ? (1 - q) * 2.5 : 1; c.font = `${u * f.z}px "Bagel Fat One",sans-serif`; c.textAlign = 'center'; const w = c.measureText(f.s).width / 2 + pad, x = Math.max(w, Math.min(size - w, f.x)), y = Math.max(u * .8, f.y - u * (.55 + .5 * back(Math.min(1, q * 3)))); c.lineWidth = u * .16; c.lineJoin = 'round'; c.strokeStyle = '#24121f'; c.strokeText(f.s, x, y); c.fillStyle = f.c || '#dcea52'; c.fillText(f.s, x, y); } c.globalAlpha = 1; }
  if (live && paint.t > t - 100) pace(t - paint.t); paint.t = live ? t : 0; if (live) raf = requestAnimationFrame(paint);
}
function puff(i, n = 9, cols = ['#fff6e0', '#ffffff', '#2a1d28'], k = 1) {
  if (calm.matches) return; const [x, y] = mid(i); n = Math.ceil(n / (slow + 1));
  for (let j = 0; j < n; j++) { const a = Math.random() * TAU, v = u * (1.6 + Math.random() * 2.6) * k; parts.push({ x, y: y + u * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - u, g: u * 7, a: 0, l: .35 + Math.random() * .3, r: u * (.04 + Math.random() * .06), q: .35 + Math.random() * .6, s: Math.random() * 12 - 6, c: cols[j % cols.length] }); }
}
const shout = (i, s, z = .5, c) => { const [x, y] = mid(i); floats.push({ x, y, s, z, c, t: now() }); wake(); };

/* ---------- playing ---------- */
// The painted Pepper over the board: a resting loop, with a matching painting for each mood that swaps in at once.
const MOODS = { happy: 'glad', grump: 'grump', shock: 'alert' };
const pepper = (() => {
  const box = $('cat2'), lean = $('lean2'), rest = $('rest2'), faces = {}; let off = 0;
  for (const [m, f] of Object.entries(MOODS)) { const i = faces[m] = new Image(); i.src = `art/${f}.webp`; i.alt = ''; i.draggable = false; i.hidden = true; lean.append(i); i.decode?.().catch(() => { }); }
  const MOVES = {
    happy: [[{ transform: 'none' }, { transform: 'scale(1.05,.92)', offset: .15 }, { transform: 'translateY(-13%) scale(.97,1.05)', offset: .45 }, { transform: 'scale(1.04,.95)', offset: .78 }, { transform: 'none' }], 430],
    grump: [[{ transform: 'none' }, { transform: 'translateX(-2.5%) scale(1.02,.94)' }, { transform: 'translateX(2.5%) scale(1.02,.94)' }, { transform: 'translateX(-1.5%)' }, { transform: 'translateX(1%)' }, { transform: 'none' }], 380],
    shock: [[{ transform: 'none' }, { transform: 'translateY(-7%) scale(.98,1.05)' }, { transform: 'none' }], 240],
  };
  return {
    feel(m, secs = 1.1) {
      clearTimeout(off); const show = k => { for (const f in faces) faces[f].hidden = f !== k; rest.style.visibility = k ? 'hidden' : ''; };
      const ready = faces[m].complete && faces[m].naturalWidth; show(ready ? m : ''); off = setTimeout(show, secs * 1000, '');
      if (!calm.matches) box.animate(MOVES[m][0], { duration: MOVES[m][1], easing: 'ease-out' });
    },
    rest() { clearTimeout(off); for (const f in faces) faces[f].hidden = true; rest.style.visibility = ''; },
    look(x) { if (!calm.matches && screen === 'game') lean.style.transform = `rotate(${Math.max(-1, Math.min(1, (x - innerWidth / 2) / 180)) * 1.6}deg)`; },
  };
})();
let clockOn = false, clockFrom = 0;
const elapsed = () => G ? G.ms + (clockOn ? now() - clockFrom : 0) : 0;
function runClock(on) { if (on === clockOn || !G) return; if (on) clockFrom = now(); else G.ms += now() - clockFrom; clockOn = on; }
const note = (...e) => { if ('djr'.includes(G.mode) && G.log && G.log.length < 590) { G.log.push([Math.floor(elapsed()), ...e]); if (G.mode === 'd' && !S.daily[G.id]) people.tell(G.id, G.log); if (G.mode === 'j' && G.id < total()) people.watch(G.id); } }; // the leaderboard replays these to check a time
const HELP = { hints: 3, finds: 1 }; // the most help one try can use, so stored hints and finds can't finish a level alone
const left = k => Math.max(0, Math.min(S[k], HELP[k] - G.used[k]));
const over = () => !G || G.won || G.lost;

const slotOf = (mode, id) => mode === 'j' && id < S.lvl ? 'r' + id : mode === 'l' ? 'l' + id : mode; // replays and missed days keep their own place, and never touch the level in progress
const saved = (slot, id, lv) => { const c = S.cur[slot]; return c && c.id === id && typeof c.st === 'string' && c.st.length === lv.n * lv.n && (!c.s || c.s === String(lv.s)) ? c : null; };
const kept = (slot, old, id, lv) => { const c = saved(slot, id, lv) || saved(old, id, lv); if (S.cur[old]?.id === id) delete S.cur[old]; return c; }; // 1.2 kept one replay and one missed day under a bare letter
const letGo = () => { clearTimeout(hold); drag = null; lastTap = { i: -1, t: 0 }; };
function start(mode, id, own, resume) {
  letGo(); pepper.rest(); if (mode !== 'x') R = null; if (G) saveNow();
  const turn = resume?.turn || 0, lv = turned(own, turn), n = lv.n, m = n * n;
  G = { mode, id, slot: slotOf(mode, id), n, r: lv.r, s: lv.s, t: lv.t, own, turn, losses: 0, used: { hints: 0, finds: 0 }, hush: 0, st: new Uint8Array(m), bad: new Uint8Array(m), at: new Float64Array(m), fade: new Float64Array(m), hist: [], treats: mode === 'x' ? 1 : 3, hints: 0, finds: 0, asked: '', ms: 0, found: 0, clean: new Set(), hint: null, won: 0, lost: false, blink: -1, log: [], pose: [], shake: 0 };
  const o = Math.floor(Math.random() * 10); for (let i = 0; i < n; i++) G.pose.push(POSES[(o + i * 3) % 10]);
  if (resume) { resume.st.split('').forEach((c, i) => { if (c === '3') { G.st[i] = 1; G.bad[i] = 1; } else G.st[i] = +c; }); G.found = [...G.st].filter(x => x === 2).length; for (const k of ['treats', 'hints', 'finds', 'asked', 'ms']) G[k] = resume[k] ?? G[k]; G.treats = Math.min(3, Math.floor(G.treats)) || 0; G.losses = resume.losses ?? (resume.refill ? 1 : 0); G.used = { ...(resume.used || { hints: G.hints, finds: G.finds }) }; G.log = Array.isArray(resume.log) ? resume.log : null; cleanFrom(resume); }
  pen = false; $('bPen').setAttribute('aria-pressed', false); clockOn = false; parts = []; floats = []; cur = -1; showCur = false;
  $('name').textContent = mode === 'j' ? `Level ${id + 1}` : mode === 'd' ? 'Daily nap' : mode === 'l' ? dayName(id) : mode === 'x' ? `${R.n} cleared` : `Endless ${n} by ${n}`;
  $('clock').hidden = !S.set.clock && !R; $('game').classList.toggle('rush', !!R); showTime();
  show('game'); warmArt(); treats(); paws(); tools(); layout(); message(); coach(); runClock(!document.hidden);
  if (!resume && !calm.matches) { G.shake = 0; cv.animate([{ scale: .9, rotate: '-1.2deg', opacity: 0 }, { scale: 1, rotate: '0deg', opacity: 1 }], { duration: 210, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }
  if (mode === 'j' && id < total()) people.watch(id); if (G.treats <= 0) lose();
}
function stash() {
  if (!G || G.mode === 'x') return; const key = G.slot, drop = () => { if (S.cur[key]?.id === G.id) delete S.cur[key]; };
  if (G.won) return drop();
  let st = ''; for (let i = 0; i < G.st.length; i++) st += G.bad[i] ? 3 : G.st[i];
  if (!/[1-4]/.test(st) && key !== 'd' && !(G.hints || G.finds || G.losses || G.treats < 3 || G.log?.length || elapsed() > 2000)) return drop(); // anything spent stays spent, also on an empty board
  S.cur[key] = { id: G.id, st, treats: G.treats, hints: G.hints, finds: G.finds, asked: G.asked, s: String(G.own.s), turn: G.turn, clean: answerText(G.clean), losses: G.losses, used: G.used, ms: Math.round(elapsed()), log: (G.mode === 'd' || G.mode === 'j') && G.log ? G.log : undefined, lv: key === 'e' ? G.own : undefined };
  const old = Object.keys(S.cur).filter(k => /^[rl]./.test(k)); if (old.length > 30) delete S.cur[old.find(k => k !== key)];
}
async function play(i = S.lvl) {
  if (i > S.lvl) i = S.lvl;
  const lv = await fetched(() => level(i)); if (lv) start('j', i, lv, kept(slotOf('j', i), 'r', i, lv));
}
async function playDaily() {
  const k = dayKey(), lv = await fetched(() => dailyOf(k)); if (!lv) return; const c = S.cur.d;
  if (c && c.id !== k) { S.cur['l' + c.id] = c; delete S.cur.d; } // an unfinished day keeps its board, also when the phone's date moves back and forth
  const v = saved('d', k, lv) || saved('l' + k, k, lv) || (S.daily[k] ? null : heard(lv)); delete S.cur['l' + k]; start('d', k, lv, v); if (!S.daily[k] && !people.dealt(k)) people.begin(k); }
async function playLate(k) { const lv = await fetched(() => dailyOf(k)); if (!lv) return; if (S.cur.d?.id === k) { S.cur['l' + k] = S.cur.d; delete S.cur.d; } start('l', k, lv, kept(slotOf('l', k), 'l', k, lv)); }
async function playEndless(again) {
  const c = S.cur.e; if (!again && c?.lv?.r) { nav++; return start('e', c.id, c.lv, saved('e', c.id, c.lv)); }
  const seed = (Math.random() * 1e9 | 0) + 1, lv = await fetched(() => makeQuilt({ n: S.endless.n, tier: S.endless.tier, seed })); if (lv) start('e', seed, lv);
}

function put(i, v, ev, delay = 0, bad = 0) {
  ev.push([i, G.st[i], G.bad[i]]); if (G.st[i] === 1 && v === 0) G.fade[i] = now() + 90;
  G.st[i] = v; G.bad[i] = bad; G.at[i] = now() + delay;
}
function commit(ev) { if (ev.length) { G.hist.push(ev); if (G.hist.length > 300) G.hist.shift(); } tools(); save(); }
function mark(i, v, ev, step) { if (G.st[i] === 2 || G.bad[i] || G.st[i] === v) return false; put(i, v, ev); audio.play(v ? 'tap' : 'untap', { step }); wake(200); return true; }

function place(i, ev = [], sure) {
  if (over() || G.st[i] === 2 || G.bad[i]) return commit(ev);
  if (!sure && now() < G.hush) { for (const [j, v, b] of ev.reverse()) { G.st[j] = v; G.bad[j] = b; } wake(200); return commit([]); } // a burst of taps can't cost more than one treat
  if (R && !timeLeft()) return timeUp();
  G.hint = null; const n = G.n, y = i / n | 0, x = i % n, t = now(); note('p', cellOf(G.turn, n, i));
  if (colOf(G.s, y) !== x) {
    put(i, 1, [], 480, 1); G.hush = t + 600; G.treats--; G.oops = { i, t }; G.shake = t + 300; audio.play('wrong'); setTimeout(() => audio.play('treat'), 160); buzz([30, 40, 50]);
    pepper.feel('grump', 1.6); treats(); paws(); tools(); saveNow(); if (!G) return; message(G.treats ? 'Not there. That cost a treat.' : ''); say(`Wrong square. ${G.treats} treats left.`); wake(700);
    if (G.treats) setTimeout(coach, 900); else { const g = G; G.lost = true; runClock(false); setTimeout(() => { if (G === g) lose(); }, 750); } return;
  }
  put(i, 2, ev); G.found++; S.naps++; if (!slipped()) G.clean.add(rowOf(i)); paws(); audio.play('place', { step: G.found - 1, of: n }); buzz(14); puff(i);
  if (S.set.fill) { // stitch away every square she rules out, rippling outwards
    let any = false; for (let j = 0; j < n * n; j++) if (!G.st[j] || G.st[j] === MAYBE) { const Y = j / n | 0, X = j % n; if (Y === y || X === x || G.r[j] === G.r[i] || (Math.abs(Y - y) < 2 && Math.abs(X - x) < 2)) { put(j, 1, ev, calm.matches ? 0 : 70 + Math.hypot(Y - y, X - x) * 26); any = true; } }
    if (any && G.found < n) setTimeout(() => audio.play('ripple'), 60);
  }
  pepper.feel('happy', .9); commit(ev); say(`Pepper is at row ${y + 1}, column ${x + 1}. ${n - G.found} to find.`); wake(900);
  if (G.found === n) win(); else { message(); coach(); }
}
function undo() { if (over() || !G.hist.length) return; clearHint(); const ev = G.hist.pop(); for (const [i, v, b] of ev.reverse()) { if (G.bad[i]) continue; if (G.st[i] === 2) G.found--; if (G.st[i] === 1 && v !== 1) G.fade[i] = now() + 90; G.st[i] = v; G.bad[i] = b; G.at[i] = 0; } paws(); audio.play('untap'); tools(); message(); coach(); wake(200); save(); }
/* Perfect Paws: one print for every Pepper found before the first miss, hint or find. What was spent stays with the level, so a slip does too. */
const slipped = () => G.treats < 3 || G.losses || G.hints || G.finds;
const rowOf = i => cellOf(G.turn, G.n, i) / G.n | 0; // in the level's own rows, so a turned board keeps them
function cleanFrom({ clean, log }) {
  if (typeof clean === 'string') return clean.split('').forEach(y => { y = parseInt(y, 36); if (y < G.n) G.clean.add(y); });
  for (const e of Array.isArray(log) ? log : []) { const c = e?.[2]; if (e?.[1] !== 'p' || colOf(G.own.s, c / G.n | 0) !== c % G.n) break; G.clean.add(c / G.n | 0); } // an older save: its guesses tell, up to the first slip
  if (!slipped()) G.st.forEach((v, i) => { if (v === 2) G.clean.add(rowOf(i)); });
}
function paws() {
  $('paws').hidden = !!R; if (R) return audio.setParts(1); // a rush is timed and ends on the first slip, so it keeps the whole tune
  const e = $('paws'), n = G.n; let k = 0; G.st.forEach((v, i) => { if (v === 2 && G.clean.has(rowOf(i))) k++; });
  if (e.children.length !== n) e.innerHTML = Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  [...e.children].forEach((p, i) => p.classList.toggle('y', i < k)); e.classList.toggle('quiet', !!slipped()); e.classList.toggle('all', k === n);
  e.setAttribute('aria-label', `${k} of ${n} found with no misses`); audio.setParts(G.found / n);
}
function treats() { [...$('treats').children].forEach((e, i) => e.classList.toggle('gone', i >= G.treats)); $('treats').setAttribute('aria-label', `${G.treats} treats left`); }
// What this level still pays, or what the daily adds, so the price of help is on the button before it is pressed.
const spent = () => ({ misses: 3 * G.losses + 3 - G.treats, hints: G.hints, finds: G.finds });
const pays = () => !!people.api && !!G.log && G.mode === 'j' && G.slot === 'j' && G.id < total() && people.scores(G.id);
const spotKey = () => G.st.join('').replaceAll(MAYBE, 0), freeHint = () => !!G.hint || G.asked === spotKey(); // asking again about the same position is free
function price(k) {
  if (k === 'hints' && freeHint()) return null;
  const was = spent(), then = { ...was, [k]: was[k] + 1 };
  if (pays()) { const p = levelPoints(G.n, was) - levelPoints(G.n, then); return p ? [`−${p} pts`, `costs ${p} ${p === 1 ? 'point' : 'points'}`] : null; }
  if (people.api && G.mode === 'd' && !S.daily[G.id]) { const s = (penalty(G.id, then) - penalty(G.id, was)) / 1000; return s < 60 ? [`+${s} s`, `adds ${s} seconds`] : [`+${s / 60} min`, `adds ${s / 60} minutes`]; }
  return null; // nothing is counted here, so help is free
}
function tools() { $('bUndo').disabled = !G.hist.length; for (const [id, k, t] of [['Hint', 'hints', 'Hint'], ['Ball', 'finds', 'Find one']]) { const c = left(k); $('n' + id).textContent = c; $('b' + id).classList.toggle('out', !c); const p = c ? price(k) : null; $('c' + id).textContent = p ? p[0] : ''; $('b' + id).setAttribute('aria-label', `${t}, ${c} left${p ? ', ' + p[1] : ''}`); } }
function message(t) { $('msg').classList.remove('card'); $('msgB').hidden = true; const k = G.n - G.found; $('msgT').textContent = t ?? (k === G.n ? 'One Pepper in every patch, row and column.' : k === 1 ? 'One more nap spot.' : `${k} nap spots left.`); }
const where = c => c.length > 4 ? ` ${c.length} squares.` : c.map(i => ` Row ${(i / G.n | 0) + 1}, column ${i % G.n + 1}.`).join('');
function card(t, b, fn) { $('msg').classList.remove('card'); void $('msg').offsetWidth; $('msg').classList.add('card'); $('msgT').textContent = t; $('msgB').hidden = !b; $('msgB').textContent = b || ''; $('msgB').onclick = fn; say(t + (G.hint ? where(G.hint.cells) : '')); }

/* hints */
function clearHint() { if (G && G.hint) { G.hint = null; tools(); message(); wake(); } }
function step(teach) {
  const st = nextStep({ n: G.n, r: G.r, s: G.s, state: G.st.map(v => v === MAYBE ? 0 : v) }); if (!st) return null;
  if (st.kind === 'fix') {
    if (teach) { st.cells = st.cells.slice(0, 1); st.text = 'This cross is in the wrong place. Clear it.'; }
    else { const y = st.cells[0] / G.n | 0; st.cells = [...Array(G.n).keys()].map(x => y * G.n + x).filter(i => G.st[i] === 1 && !G.bad[i]); st.text = 'One of the crosses in this row is wrong. Clear them and look again.'; } // the row only: naming the square would give Pepper away
  }
  return st;
}
function spot(st) { G.hint = { ...st, on: new Set([...st.why, ...st.cells]) }; tools(); wake(); }
function hint() {
  if (over() || R) return; if (G.hint && !G.hint.coach) return doHint(); const st = step(); if (!st) return;
  if (!freeHint()) { if (!left('hints')) return none('hints'); S.hints--; G.hints++; G.used.hints++; note('h'); G.asked = spotKey(); tools(); paws(); people.changed(); }
  spot(st); audio.play('hint'); card(st.text, 'Do it', doHint); save();
}
const none = what => { audio.play('untap'); message(S[what] ? what === 'hints' ? 'That’s every hint for this try. You can do it.' : 'The 8-ball only helps once per try.' : what === 'hints' ? 'No hints left. A daily nap or three new levels earns one.' : 'No finds left. A daily nap earns one.'); };
function doHint() {
  const h = G.hint; if (!h || over()) return; G.hint = null; message();
  if (h.kind === 'place') return place(h.cells[0], [], true);
  const ev = []; h.cells.forEach((i, k) => put(i, h.kind === 'mark' ? 1 : 0, ev, k * 30)); audio.play('ripple'); commit(ev); wake(400 + h.cells.length * 30); coach();
}
function coach() { // the very first level teaches itself
  if (over() || G.mode !== 'j' || G.id !== 0 || S.stars[0] != null) return; const st = step(true); if (!st) return; spot(st); G.hint.coach = true;
  card(st.text + (st.kind === 'place' ? ' Double-tap the glowing square.' : st.kind === 'fix' ? ' Tap the glowing square.' : ' Tap the glowing squares to cross them off.'));
}
/* the 8-ball finds one Pepper for you */
let rolling = false;
function find() {
  if (over() || rolling || R) return; if (!left('finds')) return none('finds'); clearHint(); rolling = true; audio.play('ball', { yes: true }); pepper.feel('shock', .9); message('The 8-ball is looking for her…'); const g = G;
  setTimeout(() => { rolling = false; if (G !== g || over()) return; const rows = [...Array(G.n).keys()].filter(y => G.st[y * G.n + colOf(G.s, y)] !== 2); const y = rows[Math.random() * rows.length | 0]; S.finds--; G.finds++; G.used.finds++; note('f'); tools(); people.changed(); place(y * G.n + colOf(G.s, y), [], true); }, 640);
}

/* touch, mouse and keyboard */
let drag = null, lastTap = { i: -1, t: 0 }, hold = 0;
const cellAt = e => { const r = cv.getBoundingClientRect(), k = size / r.width, x = Math.floor(((e.clientX - r.left) * k - pad) / u), y = Math.floor(((e.clientY - r.top) * k - pad) / u); return x < 0 || y < 0 || x >= G.n || y >= G.n ? -1 : y * G.n + x; };
cv.addEventListener('pointerdown', e => {
  if (over() || drag || (e.button && e.button !== 2)) return; e.preventDefault(); const i = cellAt(e); showCur = false; if (i < 0) return;
  const coaching = G.hint && G.hint.coach; if (G.hint && !coaching) clearHint();
  if (e.button === 2) { if (!pen) place(i); return; }
  const t = now();
  if (!pen && lastTap.i === i && t - lastTap.t < 330) { lastTap.i = -1; let ev = []; if (G.hist.length && G.hist.at(-1) === lastTap.ev) ev = G.hist.pop(); return place(i, ev); }
  try { cv.setPointerCapture(e.pointerId); } catch { }
  const what = pen ? MAYBE : 1; drag = { id: e.pointerId, i, what, v: G.st[i] === what ? 0 : what, ev: [], k: 0, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  mark(i, drag.v, drag.ev, 0); lastTap = { i, t, ev: drag.ev };
  if (!pen) hold = setTimeout(() => { if (drag && !drag.k) { const d = drag; drag = null; lastTap.i = -1; place(d.i, d.ev); } }, 430);
});
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [], r = cv.getBoundingClientRect(), s = r.width / G.n / 2.5;
  if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 8) clearTimeout(hold); // on the way to a drag, not a guess
  for (const p of all.length ? all : [e]) {
    const d = Math.max(1, Math.ceil(Math.hypot(p.clientX - drag.x, p.clientY - drag.y) / s)), ox = drag.x, oy = drag.y;
    for (let k = 1; k <= d; k++) { const i = cellAt({ clientX: ox + (p.clientX - ox) * k / d, clientY: oy + (p.clientY - oy) * k / d }); if (i >= 0 && i !== drag.i) { drag.i = i; clearTimeout(hold); drag.k++; if (drag.v ? drag.v === 1 || !G.st[i] : G.st[i] === drag.what) mark(i, drag.v, drag.ev, Math.min(20, drag.k)); } }
    drag.x = p.clientX; drag.y = p.clientY;
  }
});
const lift = e => { if (!drag || e.pointerId !== drag.id) return; clearTimeout(hold); const d = drag; drag = null; if (d.k) lastTap.i = -1; commit(d.ev); if (G.hint && G.hint.coach && G.hint.kind !== 'place' && G.hint.cells.every(i => G.st[i] === (G.hint.kind === 'fix' ? 0 : 1))) coach(); };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (!$('game').classList.contains('on') || document.querySelector('dialog[open]') || over() || e.metaKey || e.ctrlKey && e.key !== 'z' || e.altKey) return;
  const n = G.n, a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (a) { e.preventDefault(); if (cur < 0) cur = 0; else cur = Math.max(0, Math.min(n - 1, (cur / n | 0) + a[1])) * n + Math.max(0, Math.min(n - 1, cur % n + a[0])); showCur = true; cv.focus({ preventScroll: true }); const v = G.st[cur], ids = [...new Set(G.r)].sort(); say(`Row ${(cur / n | 0) + 1}, column ${cur % n + 1}, patch ${ids.indexOf(G.r[cur]) + 1}, ${v === 2 ? 'Pepper' : v === MAYBE ? 'maybe' : v ? 'crossed off' : 'empty'}`); return wake(); }
  if (e.key === 'z' || e.key === 'Z') return undo(); if (e.key === 'h' || e.key === 'H') return hint();
  if (e.key === 'p' || e.key === 'P') return pencil(!pen);
  if (document.activeElement !== cv && document.activeElement !== document.body || cur < 0) return;
  if (e.key === 'x' || e.key === 'X' || e.key === ' ') { e.preventDefault(); const ev = []; const w = pen ? MAYBE : 1; mark(cur, G.st[cur] === w ? 0 : w, ev, 0); commit(ev); } else if (e.key === 'Enter') { e.preventDefault(); if (!pen) place(cur); }
});
addEventListener('pointerdown', e => { audio.unlock(); pepper.look(e.clientX); }, { capture: true, passive: true });
addEventListener('touchend', () => audio.unlock(), { passive: true }); // some iPhones only wake sound here
$('hero2').addEventListener('pointerdown', () => { if (over()) return; pepper.feel('happy', .9); audio.play(Math.random() < .5 ? 'meow' : 'purr'); buzz(20); });
/* petting Pepper on the home screen */
const petting = (() => {
  // Where she is in the picture: head, back, underside (belly), and all the places her tail swings through.
  const MAP = ['......hh................tttt....', '......hhh.............ttttttt...', '.hh..hhhhh............tttttttt..', '.hhhhhhhhhh..........ttttttttt..', '.hhhhhhhhhhbbb.......tttttttttt.', '.hhhhhhhhhhbbbbbbb..tttttttttttt', '.hhhhhhhhhhbbbbbbbbb...ttttttttt', '.hhhhhhhhhhbbbbbbbbbb.tttttttttt', '.hhhhhhhhhhuuuuuuuuuuutttttttttt', '..hhhhhhhhhuuuuuuuuuuutttttttttt', '..bbbbbbbbuuuuuuuuuuuutttttttttt', '..bbbbbbbbuuuuuuuuuuuutttttttttt', '..bbbbb.........................', '..bbbb..........................', '...bbb..........................'];
  const BEAT = 80, LINGER = 500, box = $('hero1'), lean = $('lean1'), cat = $('titleCat'), tail = $('tail1'), faces = {}, hearts = new Set();
  let p = null, rect = null, timer = 0, hold = 0, off = 0, last = 0, seen = 0, ended = -1e9, at = '', odd = 0, worn = '', belly = 0, happy = 0, sulk = 0, sang = false, heartAt = 0, flickAt = 0, chirpAt = 0, popAt = 0, flicking = null, met = false;
  for (const [m, f] of [...Object.entries(MOODS), ['blink', 'blink']]) { const i = faces[m] = new Image(); i.decoding = 'sync'; i.src = `art/${f}.webp`; i.alt = ''; i.draggable = false; lean.append(i); i.decode?.().then(() => { i.ok = true; }, () => { }); }
  const zone = (x, y) => MAP[Math.floor((y - rect.top) / rect.height * 15)]?.[Math.floor((x - rect.left) / rect.width * 32)] || '.';
  // Only her head changes, so the loop goes on breathing and swinging its tail behind the join.
  const cut = () => { const l = worn ? '40%' : '0'; cat.style.clipPath = flicking ? `polygon(${l} 0,67% 0,67% 58%,70.5% 58%,70.5% 100%,${l} 100%)` : worn ? `inset(0 0 0 ${l})` : ''; tail.style.visibility = flicking ? 'visible' : ''; };
  const wear = m => { if (m && !faces[m].ok) m = ''; if (m === worn) return; worn = m; for (const f in faces) faces[f].style.visibility = f === m ? 'visible' : ''; cut(); };
  const move = (frames, duration) => { if (!calm.matches) lean.animate(frames.map(transform => ({ transform })), { duration, easing: 'ease-out' }); };
  const tilt = t => { if (!calm.matches || !t) lean.style.transform = t; };
  function flick(t) {
    flickAt = t + 1100; if (calm.matches || flicking || !tail.complete || !tail.naturalWidth) return;
    const a = flicking = tail.animate(['none', 'rotate(7deg)', 'rotate(-6deg)', 'rotate(3deg)', 'none'].map(transform => ({ transform })), { duration: 520, easing: 'ease-in-out' }); a.onfinish = a.oncancel = () => { if (flicking === a) { flicking = null; cut(); } }; cut();
  }
  function heart(x, y) {
    if (calm.matches || hearts.size >= (slow ? 3 : 7)) return; const h = document.createElement('i'), dx = Math.random() * 44 - 22, r = Math.random() * 40 - 20, z = .7 + Math.random() * .5, w = rect.width; h.className = 'heart'; hearts.add(h); box.parentNode.append(h);
    const go = (k, s) => `translate(${x + dx * k}px,${y - w * .26 * k}px) rotate(${r * k}deg) scale(${z * s})`; h.animate([{ transform: go(0, .3), opacity: 0 }, { transform: go(.2, 1.1), opacity: 1, offset: .18 }, { transform: go(.7, 1), opacity: 1, offset: .65 }, { transform: go(1, .8), opacity: 0 }], { duration: 1300 + Math.random() * 400, easing: 'ease-out' }).onfinish = () => { hearts.delete(h); h.remove(); };
  }
  function begin() {
    clearTimeout(hold); clearTimeout(off); const t = now(); p.on = true; p.moved = t; last = seen = t; if (!timer) { at = ''; timer = setInterval(beat, BEAT); } beat();
  }
  function beat() { // everything she does happens here, a dozen times a second, so moving a finger costs nothing
    if (screen !== 'home' || document.hidden || document.querySelector('dialog[open]')) return stop();
    const t = now(), dt = Math.min(200, t - last); last = t; if (sulk) { if (t < sulk) return; sulk = belly = 0; happy = Math.max(happy, 2500); wear(''); } // forgiven
    let z = p?.on ? zone(p.x, p.y) : '.', fresh = false; if (z !== '.') seen = t; else if (t - seen < LINGER) z = at || z; else if (!p?.on) return settle();
    if (z === at) odd = 0; else if (at && ++odd < 2) z = at; else { odd = 0; at = z; fresh = true; }
    const near = p?.on && t - p.moved < 300, body = z === 'h' || z === 'b';
    if (body) happy += dt; belly = z === 'u' && p?.on ? belly + dt : Math.max(0, belly - dt);
    if (belly > 2000) { sulk = t + 1500; audio.purr(0); audio.play('wrong'); buzz([20, 40, 20]); wear('grump'); tilt(''); return move(['none', 'translateX(-2%) scale(1.01,.96)', 'translateX(2%) scale(1.01,.96)', 'translateX(-1%)', 'none'], 380); }
    audio.purr({ h: 1, b: .85, u: .65 }[z] || 0); wear(z === 'h' ? 'happy' : z === 't' ? 'shock' : '');
    if (fresh) tilt({ h: 'rotate(1.5deg)', b: 'translateY(1.2%) scale(1.012,.97)', u: 'rotate(-.6deg)' }[z] || '');
    if (z === 't' && (fresh || near && t > flickAt)) { flick(t); if (t > chirpAt) { chirpAt = t + 5000; audio.play('meow'); } }
    if (z === 'h' && near && t > heartAt) { heartAt = t + (slow ? 900 : 380); heart(p.x - rect.left, p.y - rect.top - 14); buzz(7); }
    if (happy > 7000 && !sang) { sang = true; audio.play('meow'); }
  }
  const rest = () => { clearInterval(timer); timer = 0; audio.purr(0); tilt(''); at = ''; odd = belly = happy = sulk = 0; sang = false; };
  function settle() { const good = happy > 2000; rest(); wear(good ? 'blink' : ''); if (good) off = setTimeout(wear, 950, ''); } // a slow blink says thank you
  function stop() { clearTimeout(hold); clearTimeout(off); if (p?.on) ended = now(); p = null; rest(); for (const h of hearts) h.remove(); hearts.clear(); flicking?.cancel(); wear(''); }
  function pop(kind) { // one tap: a hop and a word. From the keyboard, a happy face and hearts come with it.
    const t = now(); if (kind && t - popAt < 250) return; popAt = t; met = true;
    move(['none', 'scale(1.05,.93)', 'translateY(-14px) scale(.97,1.05)', 'scale(1.03,.97)', 'none'], 420); audio.play(Math.random() < .5 ? 'meow' : 'purr'); buzz(20);
    if (kind && !timer) { clearTimeout(off); wear('happy'); off = setTimeout(wear, 1200, ''); for (const x of [.1, .2, .3]) heart(rect.width * x, rect.height * .3); }
  }
  box.addEventListener('pointerdown', e => {
    if (e.button || p) return; met = true; ended = -1e9; rect = box.getBoundingClientRect(); if (zone(e.clientX, e.clientY) === '.') return;
    p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: 0, on: false }; if (tail.src !== cat.src) tail.src = cat.src; try { box.setPointerCapture(e.pointerId); } catch { } hold = setTimeout(begin, 260);
  });
  box.addEventListener('pointermove', e => { if (!p || e.pointerId !== p.id) return; p.x = e.clientX; p.y = e.clientY; p.moved = now(); if (!p.on && Math.hypot(p.x - p.x0, p.y - p.y0) > 8) begin(); });
  const lift = e => { if (!p || e.pointerId !== p.id) return; clearTimeout(hold); if (p.on) ended = now(); p = null; };
  box.addEventListener('pointerup', lift); box.addEventListener('lostpointercapture', lift); box.addEventListener('pointercancel', e => { if (p && e.pointerId === p.id) stop(); }); box.addEventListener('contextmenu', e => e.preventDefault());
  box.addEventListener('click', e => { // a stroke ends in a click too, and that one is not a tap
    rect = box.getBoundingClientRect(); if (!e.detail) return pop(true); if (!p && now() - ended > 300 && zone(e.clientX, e.clientY) !== '.') pop();
  });
  for (const k of ['blur', 'resize', 'pagehide']) addEventListener(k, stop); document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  setTimeout(() => { if (!met && screen === 'home' && !document.querySelector('dialog[open]')) move(['none', 'rotate(1.6deg)', 'rotate(1.6deg)', 'none'], 1700); }, 3200); // she leans over once, as if asking
  return { stop };
})();

/* ---------- winning and losing ---------- */
// Painted Pepper loops. Each has a still for people who prefer less motion.
const STILL = new Set(['hat', 'yarn']);
const art = n => `art/${n}${calm.matches || slow > 1 || STILL.has(n) ? '' : '-loop'}.webp`;
function pose(img, n) { // the still shows at once; the loop takes over when it has arrived
  if (img.dataset.pose === n) return; img.dataset.pose = n; img.style.visibility = ''; img.src = `art/${n}.webp`; const a = art(n);
  if (!a.endsWith(`/${n}.webp`)) warm(a).then(s => { if (s && img.dataset.pose === n) img.src = s; });
}
const warm = src => { const i = new Image(); i.src = src; return i.decode().then(() => src, () => null); };
let warmed = false;
const warmArt = () => { if (!warmed) { warmed = true; ['joy', 'blep', 'huff'].forEach((n, i) => setTimeout(() => warm(art(n)), 600 + i * 500)); } };
const PICS = [[1, 'On duty'], [3, 'Incoming'], [6, 'Best shelf in the house'], [10, 'The berry'], [15, 'The blep'], [20, 'One pat, please'], [30, 'Bird report'], [40, 'Snack inspection'], [55, 'Four treats'], [75, 'Heard a noise'], [100, 'Private suite'], [150, 'Puddle patrol'], [200, 'Quilt inspector'], [300, 'A visitor'], [400, 'Paw cookies'], [500, 'First snow'], [750, 'Captain Pepper'], [1000, 'One more chapter'], [1500, 'Up, up and a nap'], [2500, 'Berry farmer'], [5000, 'Evening concert'], [10000, 'Space cat'], [15000, 'Queen Pepper']];
let winT = 0;
function win() {
  if (R) return cleared();
  G.won = now(); runClock(false); const ms = Math.round(G.ms), stars = Math.max(1, Math.min(G.treats, G.losses || G.hints + G.finds ? 2 : 3)), g = G; let pic = null, best = false; const had = cards.worth(); let earn = '', fresh7 = false, pts = 0, away = false;
  if (G.mode === 'j' && G.id < total()) { const miss = (G.log || []).filter(e => e[1] === 'p' && colOf(G.own.s, e[2] / G.n | 0) !== e[2] % G.n).length; const p = people.solved(G.id, G.n, ms, G.log, { misses: miss, hints: G.hints, finds: G.finds }); if (people.api && G.log && G.slot === 'j') { if (p == null) away = true; else pts = p; } }
  if (G.mode === 'j') { best = S.best[G.id] != null && ms < S.best[G.id]; S.best[G.id] = Math.min(ms, S.best[G.id] ?? 1e12); S.stars[G.id] = Math.max(stars, S.stars[G.id] || 0); if (G.id === S.lvl) { S.lvl++; if (S.lvl % 3 === 0) earn = give(false); const p = PICS.findIndex(p => p[0] === S.lvl); if (p >= 0) pic = p; } }
  if (G.mode === 'd' && !S.daily[G.id]) {
    const first = !S.late[G.id]; if (first) earn = give(true); S.daily[G.id] = { ms, stars, hints: G.hints, finds: G.finds }; const k = streak(); // a day already solved from the calendar has no time to hand in
    if (first && k && k % 7 === 0) { const h = S.hints, f = S.finds; S.hints = Math.max(h, Math.min(9, h + 2)); S.finds = Math.max(f, Math.min(9, f + 1)); fresh7 = true; earn = `${k} days in a row! ${S.hints > h || S.finds > f ? 'Pepper brought extra hints and a find.' : 'Your hints and finds are full.'}`; }
    if (people.api) { if (G.log && first) { S.post = { id: G.id, ms, log: G.log, at: Date.now() }; people.post(); } else S.daily[G.id].off = true; }
  }
  if (G.mode === 'l') S.late[G.id] = { ms: Math.min(ms, S.late[G.id]?.ms ?? 1e12), stars: Math.max(stars, S.late[G.id]?.stars || 0) };
  if (G.mode === 'e') S.endless.won++; S.fast[G.n] = Math.min(ms, S.fast[G.n] ?? 1e12);
  const got = cards.worth() - had; people.changed(); saveNow(); if (!G) return; message('Every Pepper found!'); pepper.feel('happy', 3); const perfect = !slipped(); setTimeout(() => perfect ? audio.finish() : audio.play('win'), 140); if (perfect && !calm.matches) shout((G.n / 2 | 0) * (G.n + 1), 'Perfect Paws', G.n * .1); buzz([20, 50, 20, 50, 60]); wake(1600);
  for (let i = 0; i < G.n * G.n; i++) if (G.st[i] === 2) setTimeout(() => { if (G === g) { puff(i, 8, FABRIC, 1.5); wake(); } }, (i / G.n | 0) * 55);
  const fin = () => { clearTimeout(winT); removeEventListener('pointerdown', fin, true); if (G === g) winSheet(ms, stars, pic, best, earn, fresh7, pts, got, away); };
  setTimeout(() => { if (G !== g) return; zoomies(); addEventListener('pointerdown', fin, true); }, calm.matches ? 0 : 330); winT = setTimeout(fin, calm.matches ? 500 : 1450);
}
function zoomies() { // Pepper tears across the screen
  if (calm.matches) return; const f = $('fx'), d = Math.min(slow ? 1 : 1.5, dpr()), c = f.getContext('2d'), W = innerWidth, H = innerHeight, k = Math.min(1.5, Math.max(.95, W / 420)); f.width = W * d; f.height = H * d; f.style.display = 'block'; audio.play('zoom'); const r = cv.getBoundingClientRect(), y = r.top + r.height * .62, t0 = now(), bits = []; let last = t0;
  (function go() {
    const t = now(), q = (t - t0) / 820, dt = Math.min(.04, (t - last) / 1000); last = t; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const x = -170 * k + (W + 380 * k) * q;
    if (q < 1) for (let j = 0; j < 3; j++) bits.push({ x: x - 50 * k, y: y + 36 * k, vx: -60 - Math.random() * 200, vy: -80 - Math.random() * 320, a: 0, c: FABRIC[Math.random() * 10 | 0], r: 3 + Math.random() * 5 });
    for (const b of bits) { b.a += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 800 * dt; c.globalAlpha = Math.max(0, 1 - b.a * 1.3); c.fillStyle = b.c; c.save(); c.translate(b.x, b.y); c.rotate(b.a * 9); c.fillRect(-b.r, -b.r * .6, b.r * 2, b.r * 1.2); c.restore(); } c.globalAlpha = 1;
    if (q < 1) { c.save(); c.translate(x, y); c.scale(k, k); drawRun(c, q * 25); c.restore(); }
    if (q < 1.8) requestAnimationFrame(go); else f.style.display = 'none';
  })();
}
const give = both => { const got = []; if (S.hints < 9) { S.hints++; got.push('a hint'); } if (both && S.finds < 9) { S.finds++; got.push('a find'); } return got.length ? `You earned ${got.join(' and ')}` : ''; };
function winSheet(ms, stars, pic, best, earn, fresh7, pts, got, away) {
  $('earn').textContent = earn; $('earn').hidden = !earn;
  if ($('dWin').open) return; document.querySelectorAll('dialog[open]').forEach(d => d.close()); const big = G.mode === 'j' && G.slot === 'j' && S.lvl % 50 === 0; pose($('winCat'), fresh7 ? 'berries' : big ? 'hat' : stars > 2 ? 'joy' : stars > 1 ? 'blep' : 'huff');
  $('winH').textContent = big ? `${S.lvl.toLocaleString('en-US')} levels${slipped() ? '!' : ', Perfect Paws'}` : !slipped() ? 'Perfect Paws' : G.mode === 'd' || G.mode === 'l' ? 'Daily nap found' : stars > 1 ? 'Nap located' : 'Found, eventually';
  $('winS').innerHTML = [0, 1, 2].map(i => `<i class="treat ${i < stars ? '' : 'no'}" style="--i:${i}"></i>`).join(''); for (let i = 0; i < stars; i++) setTimeout(() => audio.play('star', { step: i }), 170 + i * 140);
  const f = [[clock(ms), best ? 'New best time' : 'Time'], [G.hints, G.hints === 1 ? 'Hint' : 'Hints']]; if (G.finds) f.push([G.finds, G.finds === 1 ? 'Find' : 'Finds']); if (pts) f.push([`+${pts}`, pts < worth(G.n) ? `of ${worth(G.n)} points` : 'Points']); else if (away) f.push(['0', 'Points offline']); if (G.mode === 'd') f.push([streak(), 'Day streak']); if (G.mode === 'e') f.push([S.endless.won, 'Quilts done']);
  $('winF').innerHTML = f.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
  cards.row($('winJar'), got); const np = $('newPic'); np.hidden = pic == null; if (pic != null) { np.innerHTML = `<img src="photos/${pic + 1}.jpg" alt="Pepper"><span>New picture in the album: ${PICS[pic][1]}</span>`; setTimeout(() => audio.play('unlock'), 700); }
  $('winNext').textContent = G.mode === 'j' ? 'Next level' : G.mode === 'e' ? 'Another quilt' : G.mode === 'l' ? 'Back to the calendar' : people.api ? 'See the leaderboard' : 'Play levels'; $('winShare').hidden = G.mode !== 'd'; $('winShare').textContent = native.app ? 'Share result' : 'Copy result'; const asks = G.mode === 'j' && G.slot === 'j' && join.due(); $('winSign').hidden = asks || !people.api || people.on() || people.young() || !(G.mode === 'd' || G.mode === 'j' && (S.lvl === 3 || S.lvl % 10 === 0));
  const offer = G.slot === 'j' && S.lvl > 2 && S.lvl < 7 && pic == null && !S.set.music && !S.set.offered && $('winSign').hidden && !asks; $('winMusic').hidden = !offer; $('winMusic').disabled = false; $('winMusic').textContent = 'Play with music'; if (offer) { S.set.offered = true; save(); } ask('dWin'); if (native.app && G.mode === 'j' && !slipped() && !asks && S.lvl >= 15 && S.set.rated !== VERSION) { const g = G; setTimeout(() => { if (G !== g || !$('dWin').open || document.hidden) return; S.set.rated = VERSION; save(); native.review(); }, 1600); } // once a version, when things went well. Apple decides whether it shows
}
function lose() { if (!G || $('dLose').open) return; if (R) return rushSheet(); G.lost = true; runClock(false); audio.play('lose'); pose($('loseCat'), 'huff'); $('loseP').textContent = G.mode === 'e' ? 'Pepper has moved to a new quilt. Use the clues: tapping around won’t find her.' : 'Next time the board is turned around. Use the clues: tapping around won’t find her.'; ask('dLose'); }
$('winNext').onclick = () => { $('dWin').close('ok'); if (G.mode === 'j' && G.slot === 'j' && join.level(() => play(S.lvl))) return; if (G.mode === 'l') return daily(); if (G.mode === 'd' && people.api) return people.leaders('day'); G.mode === 'e' ? playEndless(true) : play(G.mode === 'j' ? G.id + 1 : S.lvl); };
$('winSign').onclick = () => { audio.play('button'); $('dWin').close('ok'); home(); people.open(); };
$('winMusic').onclick = () => { S.set.music = true; sound(); audio.play('button'); $('winMusic').textContent = 'Music is on'; $('winMusic').disabled = true; $('winNext').focus(); save(); };
$('winHome').onclick = () => { const mine = G.mode === 'j' && G.slot === 'j'; $('dWin').close('ok'); home(); if (mine) join.level(); };
$('winShare').onclick = async () => { const r = S.daily[G.id], t = `PepperDoku daily nap, ${G.id}: ${clock(r.ms)}, ${r.stars} of 3 treats, ${r.hints ? r.hints + (r.hints > 1 ? ' hints' : ' hint') : 'no hints'}${r.finds ? `, ${r.finds} ${r.finds > 1 ? 'finds' : 'find'}` : ''}`; if (native.app) try { return await native.share({ text: t }); } catch { } try { await navigator.clipboard.writeText(t); $('winShare').textContent = 'Copied'; } catch { $('winShare').textContent = t; } };
// Starting over clears the board and nothing else: treats, help, time and mistakes stay with the level.
// Only losing brings new treats, and then the board comes back turned.
function restart() {
  const { mode, id, n, own, hints, finds, asked, log, losses, treats, used, turn, clean } = G, lost = treats <= 0;
  const keep = { st: '0'.repeat(n * n), hints, finds, log, clean: answerText(clean), ms: elapsed(), ...(lost ? { treats: 3, losses: losses + 1, used: { hints: 0, finds: 0 }, turn: nextTurn(turn, n) } : { treats, losses, used, turn, asked }) };
  delete S.cur[G.slot]; clockOn = false; G = null; start(mode, id, own, keep); save();
}
$('loseAgain').onclick = () => { $('dLose').close('ok'); if (G.mode !== 'e') return restart(); delete S.cur.e; clockOn = false; G = null; playEndless(true); };
$('loseHome').onclick = () => { $('dLose').close('ok'); home(); };
function ask(id) { $(id).returnValue = ''; $(id).showModal(); }
for (const id of ['dWin', 'dLose', 'dRushEnd']) $(id).addEventListener('close', () => { if ($(id).returnValue !== 'ok') home(); }); // Escape or the phone's back gesture

/* ---------- Pepper Rush: small boards against the clock ---------- */
// R is the run being played, or null. Its boards are ordinary ones in mode 'x', which is never saved, logged or scored.
let R = null; const RUSH = 180000, BONUS = 5000, shelf = {}; // boards made ahead, by their place in a run
const LADDER = [[5, 1], [5, 2], [6, 1], [6, 2], [7, 2], [7, 3], [8, 2], [8, 3], [8, 3], [8, 4], [8, 4], [9, 3], [9, 4]];
const stitchUp = k => shelf[k] ??= (async () => {
  const [n, tier] = LADDER[Math.min(k, LADDER.length - 1)], opts = { n, tier, seed: 'rush' + Math.random() }; let t = 0;
  try { return await Promise.race([makeQuilt(opts), new Promise((_, no) => { t = setTimeout(no, 3000); })]) || generate(opts); } catch { return generate(opts); } finally { clearTimeout(t); } // a worker that never answers can't hold up a run
})();
const stock = k => { for (let j = k; j < k + 3; j++) stitchUp(j).catch(() => { delete shelf[j]; }); };
const nextQuilt = k => { stock(k); const q = shelf[k]; delete shelf[k]; return q.catch(() => null); };
const timeLeft = () => Math.max(0, R.left - elapsed());
function showTime() { const s = R && Math.ceil(timeLeft() / 1000); $('clock').textContent = clock(R ? s * 1000 : elapsed()); $('clock').classList.toggle('hurry', !!R && s <= 10); }
function rushTick(s) {
  if (over()) return; if (!s) return timeUp(); if (s === 30 || s === 10) say(`${s} seconds left`); if (s > 10) return;
  audio.play('tap', { step: 20 - s }); if (!calm.matches) $('clock').animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
}
async function rush(b) { // from the Start and Again buttons
  if (b.disabled) return; const my = ++nav, text = b.textContent; b.disabled = true; b.textContent = 'Stitching…'; const lv = await nextQuilt(0); b.disabled = false; b.textContent = text;
  if (my !== nav) return; for (const id of ['dRush', 'dRushEnd']) if ($(id).open) $(id).close('ok');
  if (!lv) { home(); return toast('That quilt did not work out. Tap Rush to try again.', 5000); }
  G = null; R = { n: 0, left: RUSH, was: S.rush.best, why: 'guess' }; S.rush.runs++; start('x', 0, lv); save();
}
function cleared() {
  G.won = now(); runClock(false); letGo(); R.left = timeLeft() + BONUS; G.ms = 0; R.n++; S.rushed++; S.rush.best = Math.max(S.rush.best, R.n); people.changed(); saveNow(); if (!G) return; // the best counts at once, so leaving keeps it
  const g = G, next = nextQuilt(R.n); $('name').textContent = `${R.n} cleared`; showTime(); message('Found them all! 5 more seconds.'); say(`Board cleared, ${R.n} so far.`); pepper.feel('happy', 2); audio.play('star', { step: 2 }); buzz([20, 40, 20]); wake(500);
  for (let i = 0; i < G.n * G.n; i++) if (G.st[i] === 2) puff(i, 5, FABRIC, 1.3);
  setTimeout(async () => { const lv = await next; if (G !== g) return; if (!lv) { home(); return toast('That quilt did not work out. Your best is saved.', 5000); } G = null; start('x', R.n, lv); }, 400);
}
function timeUp() { if (over()) return; const g = G; G.lost = true; runClock(false); letGo(); R.why = 'time'; showTime(); message('Time’s up!'); say('Time’s up!'); pepper.feel('shock', 1); buzz(60); wake(200); setTimeout(() => { if (G === g) lose(); }, 750); }
function rushSheet() {
  if ($('dRushEnd').open) return; const best = R.n > R.was, time = R.why === 'time'; stock(0); audio.play(best ? 'win' : 'purr'); pose($('rushCat'), best ? 'joy' : 'blep');
  $('rushH').textContent = best ? 'New best!' : time ? 'Time’s up' : R.n ? 'Good run' : 'One more go?'; $('rushN').textContent = R.n; $('rushT').textContent = R.n === 1 ? 'board cleared' : 'boards cleared';
  $('rushP').textContent = time ? 'The clock ran out.' : 'A wrong guess ended the run.'; $('rushB').textContent = best ? R.was ? `Your best before was ${R.was}.` : '' : S.rush.best ? `Your best is ${S.rush.best}.` : ''; cards.row($('rushJar'), R.n); ask('dRushEnd');
}
$('rushGo').onclick = () => { audio.play('button'); rush($('rushGo')); };
$('rushAgain').onclick = () => { audio.play('button'); rush($('rushAgain')); };
$('rushHome').onclick = () => { $('dRushEnd').close('ok'); home(); };
$('dRush').addEventListener('close', () => { if (screen === 'home' && $('dRush').returnValue !== 'ok') leave(); });

/* ---------- screens ---------- */
let screen = 'home';
function show(id) { leave(); if (id !== 'home' && self === top && !history.state?.pd) try { history.pushState({ pd: 1 }, ''); } catch { } screen = id; for (const e of document.querySelectorAll('.screen')) e.classList.toggle('on', e.id === id); }
function labels() { $('tPlay').textContent = `Level ${S.lvl + 1}`; const d = S.daily[dayKey()], k = streak(); $('tDaily').textContent = d ? `Done in ${clock(d.ms)}` : k ? `${k} day streak` : 'New today'; $('tRush').textContent = S.rush.best ? `Best ${S.rush.best}` : '3 minutes'; cards.label(); }
const quit = () => { letGo(); R = null; if (G) { runClock(false); saveNow(); G = null; } audio.setParts(1); };
function home() { quit(); labels(); show('home'); }
addEventListener('popstate', () => { if (people.linked()) return; /* a friend's link, not the back button */ if (screen === 'home') history.back(); else { document.querySelectorAll('dialog[open]').forEach(d => d.close('ok')); home(); } });
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
const lvImg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4 7 12l8 8"/></svg>';
document.querySelectorAll('.back').forEach(b => { b.innerHTML = lvImg; b.onclick = () => { audio.play('button'); if (screen === 'cards' && cards.guest) stats.back(); else if (screen === 'stats' && stats.guest) people.back(); else if (screen === 'friends') people.leaders(); else home(); }; });
for (const id of ['lvPrev', 'lvNext', 'calPrev', 'calNext']) $(id).innerHTML = lvImg;
const tap = (id, fn) => { $(id).onclick = () => { audio.play('button'); fn(); }; };
tap('bPlay', () => play()); tap('bDaily', () => daily()); tap('bRush', () => { leave(); stock(0); pose($('rushPic'), 'trophy'); $('rushBest').textContent = S.rush.best ? `Your best is ${S.rush.best}.` : ''; ask('dRush'); }); tap('bBack', home); tap('bRules', () => rules()); tap('bHint', hint); tap('bRestart', () => { if (!over() && !R) restart(); });
const pencil = on => { pen = on; $('bPen').setAttribute('aria-pressed', on); if (!over() && !G.hint) message(on ? 'Pencil on. Tap squares where she might be.' : undefined); };
$('bUndo').onclick = undo; tap('bPen', () => pencil(!pen)); tap('bBall', find);
let page = 0; const PAGE = 100;
function levelPage(p) {
  const last = Math.ceil(Math.max(total() || 200, S.lvl + 1) / PAGE) - 1; page = Math.max(0, Math.min(last, p)); const a = page * PAGE, end = Math.min(a + PAGE, Math.max(total() || 200, S.lvl + 1));
  $('lvAt').textContent = `${(a + 1).toLocaleString('en-US')} to ${end.toLocaleString('en-US')}`; $('lvPrev').disabled = !page; $('lvNext').disabled = page === last; $('lvNow').hidden = page === Math.floor(S.lvl / PAGE);
  $('lv').innerHTML = Array.from({ length: end - a }, (_, k) => { const i = a + k; return `<button data-i="${i}" ${i > S.lvl ? 'disabled' : ''} class="${i === S.lvl ? 'now' : ''} ${i > 998 ? 'long' : ''}" style="--f:${FABRIC[(i / 10 | 0) % 10]}" aria-label="Level ${i + 1}${S.stars[i] ? `, ${S.stars[i]} treats` : ''}">${i + 1}${i <= S.lvl ? `<i class="s${Math.min(3, S.stars[i] || 0)}"></i>` : ''}</button>`; }).join('');
  const n = $('lv').querySelector('.now'); if (n) n.scrollIntoView({ block: 'center' }); else $('lv').parentNode.scrollTop = 0;
}
tap('bLevels', async () => { show('levels'); levelPage(Math.floor(S.lvl / PAGE)); if (!L && await ready() && screen === 'levels') levelPage(page); });
tap('lvPrev', () => levelPage(page - 1)); tap('lvNext', () => levelPage(page + 1)); tap('lvNow', () => levelPage(Math.floor(S.lvl / PAGE)));
$('lv').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { audio.play('button'); play(+b.dataset.i); } };
tap('bAlbum', () => { $('album').innerHTML = PICS.map(([at, name], i) => `<div class="pol" style="--r:${(i * 37 % 7 - 3) * .8}deg">${S.lvl >= at ? `<img loading="lazy" src="photos/${i + 1}.jpg" alt="Pepper: ${name}">${name}` : `<div>Finish level ${at} to see this one</div>Not yet`}</div>`).join(''); show('photos'); });
const seg = (id, opts, k) => { $(id).innerHTML = opts.map(([v, t]) => `<button data-v="${v}" aria-pressed="${S.endless[k] === v}">${t}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; S.endless[k] = +b.dataset.v; audio.play('tap'); seg(id, opts, k); save(); }; };
const sizes = [6, 7, 8, 9, 10].map(n => [n, `${n}×${n}`]), tiers = [[2, 'Gentle'], [3, 'Tricky'], [4, 'Fiendish']];
tap('bEndless', () => { leave(); pose($('endCat'), 'yarn'); $('dEnd').returnValue = ''; const c = S.cur.e; $('endOn').hidden = !c?.lv; if (c?.lv) $('endOn').textContent = `Continue my ${c.lv.n}×${c.lv.n} quilt`; $('endGo').textContent = c?.lv ? 'Make a new quilt' : 'Make a quilt'; seg('segN', sizes, 'n'); seg('segT', tiers, 'tier'); $('dEnd').showModal(); });
$('endGo').onclick = async () => { const b = $('endGo'); b.textContent = 'Stitching…'; const had = G; await playEndless(true); b.textContent = 'Make a quilt'; if ($('dEnd').open && (G !== had || !$('toast').hidden)) $('dEnd').close('ok'); };
$('endOn').onclick = () => { audio.play('button'); $('dEnd').close('ok'); playEndless(); };
$('dEnd').addEventListener('close', () => { if (screen === 'home' && $('dEnd').returnValue !== 'ok') leave(); });
const SETS = [['sound', 'Sounds'], ['music', 'Music'], ['buzz', 'Vibration', native.app ? '' : 'On phones that support it'], ['fill', 'Easier: cross off for me', 'When you find Pepper, cross off every square she rules out'], ['prints', 'Patterned quilts', 'Each fabric gets its own pattern, so you don’t need colors to tell them apart'], ['bold', 'Extra bold patterns', 'Stronger lines, for when some colors look alike to you'], ['clock', 'Show the timer']];
tap('bSet', () => { leave(); $('sets').innerHTML = SETS.map(([k, t, d]) => `<label class="row"><span>${t}${d ? `<small>${d}</small>` : ''}</span><input class="sw" type="checkbox" id="s-${k}" ${S.set[k] ? 'checked' : ''}></label>`).join(''); $('wipe').textContent = 'Erase my progress'; $('wipe').hidden = people.on(); napRow(); if (native.app) center.label(); people.hidden(); $('pages').hidden = !people.api; $('ver').textContent = `PepperDoku ${VERSION}`; $('dSet').showModal(); });
$('sets').onchange = e => { const k = e.target.id.slice(2), v = S.set[k] = e.target.checked, also = k === 'bold' && v ? 'prints' : k === 'prints' && !v ? 'bold' : ''; if (also) $('s-' + also).checked = S.set[also] = v; /* bold patterns are patterns too */ if (e.target.id === 's-music') S.set.offered = true; sound(); audio.play('tap'); save(); };
$('wipe').onclick = () => { if ($('wipe').textContent !== 'Tap again to erase everything') { $('wipe').textContent = 'Tap again to erase everything'; return; } const { seen, age, join, set, hints, finds, daily, late, cur, me, post, blocked } = S, k = dayKey(); people.forget(); S = fresh(); Object.assign(S, { seen, age, join, set, blocked, me, post, hints: Math.min(5, hints), finds: Math.min(5, finds) }); // erasing is not a second go at today's puzzle, or a refill
  if (daily[k]) S.daily[k] = daily[k]; if (late[k]) S.late[k] = late[k]; if (cur.d?.id === k) S.cur.d = cur.d; if (cur['l' + k]) S.cur['l' + k] = cur['l' + k]; saveNow(); $('dSet').close(); home(); };
/* only in the app: a call once a day. iOS asks for permission the first time it is switched on, and never before */
const NAPS = [[9, '9 am'], [13, '1 pm'], [19, '7 pm']], remind = () => native.remind(S.set.nap ? S.set.napAt : null, !!S.daily[dayKey()]);
function napRow() {
  if (!native.app) return; $('nap').hidden = false; $('napOn').checked = S.set.nap; $('napAt').hidden = !S.set.nap;
  $('napAt').innerHTML = NAPS.map(([v, t]) => `<button data-v="${v}" aria-pressed="${S.set.napAt === v}">${t}</button>`).join('');
}
$('napOn').onchange = async () => {
  audio.play('tap'); const on = $('napOn').checked, yes = on && await native.mayRemind(); if (on !== $('napOn').checked) return; // switched back while iOS was asking
  S.set.nap = yes; saveNow(); napRow(); remind(); if (on && !yes) toast('Notifications are off for PepperDoku. You can allow them in your iPhone’s Settings.', 5000);
};
$('napAt').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; audio.play('tap'); S.set.napAt = +v; save(); napRow(); remind(); };
$('pages').onclick = e => { const a = e.target.closest('a'); if (!a) return; audio.play('button'); if (native.app) { e.preventDefault(); native.visit(a.getAttribute('href')); } };
const sound = () => { audio.setSound(S.set.sound); audio.setMusic(S.set.music); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { audio.play('button'); b.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('close', () => { if (screen === 'game' && !over() && !document.hidden) runClock(true); }); d.addEventListener('pointerdown', e => { if (e.target === d && !['dWin', 'dLose', 'dRushEnd', 'dChest'].includes(d.id)) d.close(); }); });
function rules() {
  runClock(false); pose($('ruleCat'), 'wave');
  const R = [['aabaabccb', [0, 8], 'One Pepper in every fabric patch.'], ['aaabbbccc', [1], 'One Pepper in every row and every column.'], ['aabcabccb', [4], 'Peppers never touch, not even at the corners.']];
  $('rl').innerHTML = R.map(r => `<li><canvas></canvas><span>${r[2]}</span></li>`).join(''); $('dRules').showModal();
  painted.then(() => R.forEach(([r, cats], k) => {
    const c = $('rl').children[k].firstChild, w = 84 * dpr(); c.width = c.height = w; const x = c.getContext('2d'), q = w / 3; x.drawImage(paintQuilt(3, r, w, fabric()), 0, 0);
    for (let i = 0; i < 9; i++) { x.save(); x.translate((i % 3 + .5) * q, ((i / 3 | 0) + .5) * q); const y = i / 3 | 0, X = i % 3; if (cats.includes(i)) { drawPose(x, k ? 'sit' : 'blep', '', q * .88); } else if (cats.some(j => k === 0 ? r[j] === r[i] : k === 1 ? (j / 3 | 0) === y || j % 3 === X : true)) { x.strokeStyle = '#fffaf0'; x.lineWidth = q * .1; x.lineCap = 'round'; x.beginPath(); x.moveTo(-q * .16, -q * .16); x.lineTo(q * .16, q * .16); x.moveTo(q * .16, -q * .16); x.lineTo(-q * .16, q * .16); x.stroke(); } x.restore(); }
  }));
}

/* ---------- the website's extras ---------- */
const people = createAccount({ opened: i => { if (G?.mode === 'j' && G.id === i && !over()) tools(); }, // it counts now, so help has a price
  native, version: VERSION, $, audio, toast, save, saveNow, pose, clock, dayKey, calm, tap, buzz, show, quit, home, labels,
  get state() { return S; }, get screen() { return screen; },
  reset(who) { quit(); const { seen, age, join, set, blocked, cur, parked, held, wins } = S; S = fresh(); Object.assign(S, { seen, age, join: { ...join, lvl: true }, set, blocked, parked: who ? { ...parked, [who]: cur } : parked, held: who && Object.keys(wins).length ? { ...held, [who]: wins } : held }); saveNow(); home(); }, // open boards, and levels the server hasn't counted yet, wait for the same player, so signing out is not a fresh try
  full: () => cards.ready(), card: fav => cards.thumb(fav), visit: j => stats.visit(j), guest: () => stats.name, stats: () => stats.open(),
  unpark(who) { const c = S.parked[who]; if (c) { S.cur = { ...S.cur, ...c }; delete S.parked[who]; } if (S.held[who]) { S.wins = { ...S.wins, ...S.held[who] }; delete S.held[who]; } },
});

const cards = createCards({
  native, $, audio, toast, saveNow, pose, calm, tap, buzz, ask, say, dayKey, show, FABRIC, changed: () => people.changed(), server: () => !!people.api, fill: () => people.fill(), treasure: id => join.card(id),
  get state() { return S; }, get screen() { return screen; }, get slow() { return slow; },
});
const join = createJoin({ $, audio, pose, calm, tap, buzz, dayKey, saveNow, people, cards, get state() { return S; } }); // Pepper asks players without an account to join
const stats = createStats({
  $, audio, pose, clock, dayKey, calm, tap, buzz, show, quit, people, cards,
  get state() { return S; }, get screen() { return screen; },
});
tap('bStats', () => { $('dSet').close(); stats.open(); });
for (const [id, d] of [['winJar', 'dWin'], ['rushJar', 'dRushEnd']]) tap(id, () => { $(d).close('ok'); quit(); cards.open(); if (cards.ready()) cards.begin(); });

/* ---------- the daily screen: today and the calendar ---------- */
const dayName = k => new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
let month = '';
function daily() {
  quit(); const k = dayKey(), d = S.daily[k], run = streak(), on = run % 7 || (run && d ? 7 : 0); month = k.slice(0, 7); show('daily');
  $('dayGo').innerHTML = `<b>${d ? 'Play it again' : S.cur.d?.id === k ? 'Keep playing' : 'Play today'}</b><span>${d ? `Done in ${clock(d.ms)}` : dayName(k)}</span>`;
  $('week').innerHTML = [1, 2, 3, 4, 5, 6, 7].map(i => `<i class="${i <= on ? 'y' : ''}">${i === 7 ? '<svg viewBox="0 0 36 36" width="24"><g fill="#dc2f45" stroke="#fff6e0" stroke-width="1.5"><circle cx="11" cy="14" r="7"/><circle cx="24" cy="12" r="7"/><circle cx="18" cy="24" r="8"/></g></svg>' : i}</i>`).join('');
  $('weekT').textContent = `${run ? `${run} ${run === 1 ? 'day' : 'days'} in a row. ` : ''}Every 7th day in a row brings extra hints and a find.`;
  $('dayLead').hidden = !people.api; calendar();
}
tap('dayGo', playDaily); tap('dayLead', () => people.leaders('day'));
function calendar() {
  const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), len = new Date(y, m, 0).getDate(), today = dayKey(); $('calT').textContent = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); $('calNext').disabled = month >= today.slice(0, 7); $('calPrev').disabled = month <= '2026-01';
  $('days').innerHTML = [...'SMTWTFS'].map(c => `<span aria-hidden="true">${c}</span>`).join('') + '<span></span>'.repeat(first.getDay()) + Array.from({ length: len }, (_, i) => { const k = `${month}-${String(i + 1).padStart(2, '0')}`, on = S.daily[k], late = S.late[k]; return `<button data-k="${k}" class="${on ? 'y' : late ? 'late' : ''} ${k === today ? 'now' : ''}" ${k > today || k < '2026-01-05' ? 'disabled' : ''} aria-label="${dayName(k)}${on ? ', done' : late ? ', done late' : ''}">${i + 1}</button>`; }).join('');
}
const turn = d => { const [y, m] = month.split('-').map(Number), n = new Date(y, m - 1 + d, 1); month = dayKey(n).slice(0, 7); calendar(); };
tap('calPrev', () => turn(-1)); tap('calNext', () => turn(1));
$('days').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; audio.play('button'); b.dataset.k === dayKey() ? playDaily() : playLate(b.dataset.k); };

/* ---------- heartbeat: Pepper, blinking cats, clock ---------- */
let lastSec = -1, blinkAt = 0;
setInterval(() => { // a slow timer, so an untouched board costs no frames
  if (!G || screen !== 'game' || G.won || document.hidden) return; const t = now(), s = R ? Math.ceil(timeLeft() / 1000) : elapsed() / 1000 | 0;
  if (s !== lastSec) { lastSec = s; showTime(); if (R) rushTick(s); else if (s % 5 === 0) save(); }
  if (t > blinkAt && !calm.matches) { if (G.blink >= 0) { G.blink = -1; blinkAt = t + 700 + Math.random() * 1800; } else { const c = []; for (let i = 0; i < G.st.length; i++) if (G.st[i] === 2) c.push(i); G.blink = c.length ? c[Math.random() * c.length | 0] : -1; blinkAt = t + 60; } if (G.found) wake(); }
}, 120);
const rest = () => { runClock(false); saveNow(); native.flush(); remind(); }, wakeUp = () => { remind(); if (screen === 'home') labels(); else if (screen === 'game' && !over() && !document.querySelector('dialog[open]')) runClock(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else wakeUp(); });
native.watch(() => { audio.rest(true); rest(); }, () => { audio.rest(false); wakeUp(); }); // the app hears it from iOS as well, which is surer
let rz = 0; new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(layout); }).observe(document.body);

$('logo').innerHTML = ['Pepper', 'Doku'].map((w, r) => `<div>${[...w].map((ch, i) => `<span style="--i:${r * 6 + i};--f:${FABRIC[[0, 2, 1, 7, 3, 4, 5, 6, 0, 2][r * 6 + i]]};--r:${[-5, 3, -2, 4, -3, 5, 3, -4, 5, -3][r * 6 + i]}deg">${ch}</span>`).join('')}</div>`).join('');
sound(); layout(); home(); remind(); requestAnimationFrame(() => native.ready()); setTimeout(center.start, 1200);
native.late = () => { adopt('Welcome back. Everything you’ve done is here.'); center.again(); sound(); remind(); people.show(); people.refresh(); }; native.tapped(() => { if (screen === 'home' && !document.querySelector('dialog[open]')) daily(); });
/* Pepper says hello to a new player, and brings a returning one a letter when an update has something new. Neither ever covers a game. */
const mail = { audio, pose, get calm() { return calm.matches; }, get slow() { return slow; }, quilts: v => { S.set.prints = S.set.bold = v !== 'plain'; saveNow(); } }, read = () => { S.seen = VERSION; saveNow(); flag(); }, keeps = () => { try { return JSON.parse(localStorage.getItem(KEY)).seen === S.seen; } catch { return false; } };
// The News button is always there. Its dot, and the letter Pepper brings, stay visit after visit until the news has been opened.
const played = () => S.lvl || S.naps || S.endless.won || S.rush.runs || S.cards.log || Object.keys(S.daily).length || Object.keys(S.cur).length || S.acct.on;
const unread = () => S.seen || played() ? since(S.seen) : null, flag = () => { const on = !!unread(); $('bNews').classList.toggle('new', on); $('bNews').setAttribute('aria-label', on ? 'News from Pepper, not read yet' : 'News from Pepper'); };
const readNews = () => news(mail, unread() || since(''), { now: true, read });
$('bNews').onclick = readNews; $('mailAgain').onclick = () => { $('dSet').close(); readNews(); }; flag();
const newcomer = !S.seen && !played(), link = people.invited(); // a friend's link comes first
const greet = () => {
  const letter = newcomer && !S.lvl && !S.naps ? null : unread(); // also when they signed up a minute ago, to be friends
  if (S.seen && !letter || screen !== 'home' || document.querySelector('dialog[open]')) return; // nothing new, or busy already: next time
  if (!letter) { read(); if (keeps()) welcome(mail); return; } // one hello is enough, skipped or not; a browser that saves nothing would repeat it every time, so it gets none
  news(mail, letter, { read });
};
setTimeout(() => link ? link.then(greet) : greet(), calm.matches ? 0 : 900);
document.fonts?.ready.then(() => wake());
if (!calm.matches) warm(art('title')).then(s => { if (s) $('titleCat').src = $('rest2').src = s; });
