// PepperDoku offline worker. build.mjs fills in the constants.
const VERSION = '{{VERSION}}';
const ASSETS = {{ASSETS}};
const PHOTOS = {{PHOTOS}};
const PACKS = {{PACKS}}; // later levels and the bigger animations, kept once they are used
const CORE = `pepperdoku-core-${VERSION}`, ALBUM = 'pepperdoku-album-{{PHOTOS_ID}}', LEVELS = 'pepperdoku-levels-{{PACKS_ID}}';
const HTML_TIMEOUT = 1200;

const HOME = new URL('./', self.location).href;
const abs = p => new URL(p, HOME).href;
const assets = new Set(ASSETS.map(abs)), photos = new Set(PHOTOS.map(abs)), packs = new Set(PACKS.map(abs));
const pool = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };

async function install() {
  const core = await caches.open(CORE);
  // The page has to be this very version, or it would ask for files this cache lacks.
  const page = await fetch(HOME, { cache: 'no-cache' });
  if (!page.ok || !(await page.clone().text()).includes(VERSION)) throw new Error('page and worker versions differ');
  await pool(assets, 4, async url => {
    // Names carry a content hash, so a copy from the previous version is as good as new.
    const r = await caches.match(url) || await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    await core.put(url, r);
  });
  await core.put(HOME, page);
}
self.addEventListener('install', e => e.waitUntil(install()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // Later levels and pictures already kept for offline play move along; only what changed is fetched again.
  let missed = false;
  for (const [name, list] of [[LEVELS, packs], [ALBUM, photos]]) for (const url of list) try {
    const to = await caches.open(name); if (await to.match(url)) continue;
    const r = await caches.match(url); if (r) await to.put(url, r);
  } catch { missed = true; } // no room: the old copy stays where it is, and cacheFirst still finds it
  for (const k of await caches.keys()) if (k.startsWith('pepperdoku-') && k !== CORE && k !== ALBUM && k !== LEVELS && !(missed && !k.startsWith('pepperdoku-core-'))) await caches.delete(k);
  await self.clients.claim();
})()));

let filling = null;
const fillAlbum = () => filling ??= (async () => {
  const album = await caches.open(ALBUM);
  for (const url of photos) if (!await album.match(url)) { const r = await fetch(url); if (r.ok) await album.put(url, r); }
})().catch(() => {}).finally(() => { filling = null; });

self.addEventListener('message', e => {
  if (e.data?.type === 'photos') e.waitUntil(fillAlbum());
  if (e.data?.type === 'take-over' && e.data.v === VERSION) e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (open.length < 2) await self.skipWaiting(); // another tab may be mid-level on the old version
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
async function cacheFirst(e, name, url) {
  const cache = await caches.open(name), hit = await cache.match(url) || name !== CORE && await caches.match(url);
  if (hit) return hit;
  const r = await fetch(e.request);
  if (r.ok) e.waitUntil(cache.put(url, r.clone()));
  return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), url = u.origin + u.pathname;
  if (e.request.mode === 'navigate') { if (url === HOME || url === HOME + 'index.html') e.respondWith(page(e)); return; }
  if (assets.has(url)) e.respondWith(cacheFirst(e, CORE, url));
  else if (packs.has(url)) e.respondWith(cacheFirst(e, LEVELS, url));
  else if (photos.has(url)) { e.respondWith(cacheFirst(e, ALBUM, url)); e.waitUntil(fillAlbum()); }
});
