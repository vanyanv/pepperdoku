// PepperDoku offline worker. build.mjs fills in the constants.
//
// Two stores. CORE holds one version's page and code, all or nothing, so a page never meets files of another version.
// PICS holds pictures, films and later levels under a fingerprint of what is in them, not under their address. So it outlives
// updates: a picture that did not change is never downloaded again, and one that no version needs any more is thrown away.
const VERSION = '{{VERSION}}';
const FILES = {{CORE}}; // needed to play: complete before this version takes over
const OTHER = {{OTHER}}; // folder -> name -> fingerprint
const SOON = {{SOON}}; // what the next minutes need, fetched quietly
const SALES = {{SALES}}; // for each pack: from which day to which it is sold, or null, and its pictures in the shop
const GO = {{GO}}; // go.js, the script of the pages behind shared links
const CORE = `pepperdoku-core-${VERSION}`, PICS = 'pepperdoku-pics';
const HTML_TIMEOUT = 1200;

const HOME = new URL('./', self.location).href;
const abs = p => new URL(p, HOME).href;
const core = new Set(FILES.map(abs)), pics = new Map();
for (const d in OTHER) for (const n in OTHER[d]) pics.set(abs(d + n), abs('-/' + OTHER[d][n]));
// A file that was missing for a moment may be remembered as missing for a year, so ask past the browser's own memory once.
const get = async (url, how) => { const r = await fetch(url, how); return r.ok ? r : fetch(url, { ...how, cache: 'reload' }); };
const pool = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };

async function install() {
  const mine = await caches.open(CORE);
  // The page has to be this very version, or it would ask for files this cache lacks.
  const page = await fetch(HOME, { cache: 'no-cache' });
  if (!page.ok || !(await page.clone().text()).includes(VERSION)) throw new Error('page and worker versions differ');
  await pool(core, 4, async url => {
    // Names carry a content hash, so a copy from the previous version, or from a download that broke off, is as good as new.
    const r = await caches.match(url) || await get(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    await mine.put(url, r);
  });
  await mine.put(HOME, page);
}
self.addEventListener('install', e => e.waitUntil(install()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // Pictures and levels that older versions kept under their address move along. PICS drops what nothing needs any more.
  const store = await caches.open(PICS), needed = new Set(pics.values()), old = (await caches.keys()).filter(k => k.startsWith('pepperdoku-') && k !== CORE && k !== PICS);
  const have = new Set((await store.keys()).map(r => r.url));
  let full = false;
  for (const k of old) { const from = await caches.open(k); for (const q of await from.keys()) { const to = pics.get(q.url); if (to && !have.has(to)) try { await store.put(to, await from.match(q)); have.add(to); } catch { full = true; } } }
  for (const url of have) if (!needed.has(url)) await store.delete(url);
  for (const k of old) if (!full || k.startsWith('pepperdoku-core-')) await caches.delete(k); // no room: the old copies stay where they are, and kept() still finds them
  await self.clients.claim();
})()));

/** From the store, else from the network and into the store. A full phone still gets its picture. */
async function kept(url, quiet) {
  const key = pics.get(url), store = await caches.open(PICS), hit = await store.match(key) || await caches.match(url);
  if (hit) return hit;
  const r = await get(url, quiet ? { priority: 'low' } : undefined);
  if (r.status === 200) { const put = store.put(key, r.clone()); if (quiet) await put; else await put.catch(() => {}); }
  return r;
}
// Safari plays a film only if it gets the piece it asked for.
async function piece(r, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || ''); if (!m || r.status !== 200 || !m[1] && !m[2]) return r;
  const all = await r.blob(), size = all.size, from = m[1] ? +m[1] : Math.max(0, size - m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${from}-${to}/${size}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}

// The quiet part: one at a time, with a breath in between, and it stops at the first sign of trouble (offline, storage full).
let queue = [], busy = null;
const collect = urls => { queue = [...new Set([...urls.map(abs), ...queue])].filter(u => pics.has(u));
  return busy ??= (async () => {
    const store = await caches.open(PICS), have = new Set((await store.keys()).map(r => r.url));
    while (queue.length) { const u = queue.shift(); if (have.has(pics.get(u))) continue; const r = await kept(u, true); if (!r.ok && r.status !== 404) break; have.add(pics.get(u)); await new Promise(f => setTimeout(f, 60)); }
  })().catch(() => {}).finally(() => { queue = []; busy = null; }); };

const sold = s => { if (!s) return true; const d = new Date().toISOString().slice(5, 10), [a, b] = s; return a <= b ? d >= a && d <= b : d >= a || d <= b; };
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.frameType !== 'nested'); // the openings page is no second tab
self.addEventListener('message', e => {
  if (e.data?.type === 'keep' && Array.isArray(e.data.urls)) e.waitUntil(collect(e.data.urls.map(String)));
  if (e.data?.type === 'soon') e.waitUntil(collect([...SOON, ...SALES.filter(([s]) => sold(s)).slice(0, 3).flatMap(s => s[1])]));
  if (e.data?.type === 'stop') queue = []; // a board or an opening starts: the page asks again when it is over
  if (e.data?.type === 'take-over' && e.data.v === VERSION) e.waitUntil((async () => {
    if ((await windows()).length < 2) await self.skipWaiting(); // another tab may be mid-level on the old version
  })());
});

async function page(e) {
  const net = fetch(e.request).then(r => { if (!r.ok) throw new Error(r.status); return r; });
  net.catch(() => {});
  let timer;
  try {
    return await Promise.race([net, new Promise((_, no) => { timer = setTimeout(no, HTML_TIMEOUT); })]);
  } catch {
    // Network pages are never stored: the cached page always matches the cached files.
    return await (await caches.open(CORE)).match(HOME) || net;
  } finally { clearTimeout(timer); }
}
async function code(url, how) {
  const mine = await caches.open(CORE), hit = await mine.match(url); if (hit) return hit;
  const r = await get(url, how); if (r.ok) mine.put(url, r.clone()).catch(() => {}); return r;
}
// A shared link, /s/<id>: this phone has the game, so it goes straight there, online or not. A page and no redirect, because what follows the # of the
// link has to come along ("daily#2026-12-28.102"), a redirect to another # drops it, and only the page itself knows it in every browser.
const link = id => new Response(`<!doctype html><meta charset="utf-8"><title>PepperDoku</title><script data-id="${id}">${GO}</script>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' } });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), url = u.origin + u.pathname;
  if (core.has(url)) e.respondWith(code(url, e.request.cache === 'reload' ? { cache: 'reload' } : undefined)); // also the openings page in its frame
  else if (pics.has(url)) { const range = e.request.headers.get('range'); e.respondWith(kept(url).then(r => range ? piece(r, range) : r)); }
  else if (e.request.mode === 'navigate' && (url === HOME || url === HOME + 'index.html')) e.respondWith(page(e));
  else if (e.request.mode === 'navigate') { const id = /^s\/([\w-]+)\/?$/.exec(url.slice(HOME.length))?.[1]; if (id && url.startsWith(HOME)) e.respondWith(link(id)); }
});
