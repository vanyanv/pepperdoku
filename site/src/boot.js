// Registers the service worker once the game has finished loading, so it never competes with
// the first paint. It never reloads the page.
const V = document.currentScript.dataset.v;
if ('serviceWorker' in navigator && isSecureContext) {
  const go = async () => {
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
    if (!(navigator.connection && navigator.connection.saveData)) {
      navigator.serviceWorker.ready.then(r => setTimeout(() => r.active.postMessage({ type: 'photos' }), 15000));
    }
  };
  const soon = () => setTimeout(() => go().catch(() => { /* the game works without it */ }), 300);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
}
