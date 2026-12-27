// Registers the service worker once the game has finished loading, so it never competes with
// the first paint. It never reloads the page.
//
// The game can ask for pictures to be kept for offline play, for example the player's own cards:
//   dispatchEvent(new CustomEvent('pd-keep', { detail: [`t/${id}.webp`, ...] }))
// They are fetched one by one in the background, and never when the player saves data.
const V = document.currentScript.dataset.v;
if ('serviceWorker' in navigator && isSecureContext) {
  const line = navigator.connection, sparing = () => line && (line.saveData || /2g/.test(line.effectiveType || ''));
  const keep = new Set(); let calm = false, timer = 0;
  const pass = () => { clearTimeout(timer); timer = setTimeout(() => { if (!calm || !keep.size || sparing()) return;
    navigator.serviceWorker.ready.then(r => { r.active.postMessage({ type: 'keep', urls: [...keep] }); keep.clear(); }); }, 1000); };
  addEventListener('pd-keep', e => { if (Array.isArray(e.detail)) { e.detail.forEach(u => keep.add(String(u))); pass(); } });

  // What this page showed before its worker was there is kept too. It comes from the browser's own memory, so it costs nothing.
  const seen = () => { const urls = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(new URL('a/', location.href).href)); if (urls.length) navigator.serviceWorker.controller.postMessage({ type: 'keep', urls }); };

  const go = async () => {
    if (navigator.serviceWorker.controller) seen(); navigator.serviceWorker.addEventListener('controllerchange', seen);
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    // A new version waits until it is safe. This page may invite it in only when the page itself
    // is already that version; the worker also checks that no other tab is open.
    const invite = () => reg.waiting && reg.waiting.postMessage({ type: 'take-over', v: V });
    const watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed') invite(); });
    invite(); watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));

    // Installed apps can stay open for days: look for a new version on return, at most hourly.
    let looked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - looked > 36e5) { looked = Date.now(); reg.update().catch(() => {}); }
    });
    navigator.serviceWorker.ready.then(() => setTimeout(() => { calm = true; if (!sparing()) navigator.serviceWorker.ready.then(r => r.active.postMessage({ type: 'soon' })); pass(); }, 8000));
  };
  const soon = () => setTimeout(() => go().catch(() => { /* the game works without it */ }), 300);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
}
