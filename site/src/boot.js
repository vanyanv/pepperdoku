// Registers the service worker once the game has finished loading, so it never competes with
// the first paint. It never reloads the page.
//
// The game can ask for pictures to be kept for offline play, for example the player's own cards:
//   dispatchEvent(new CustomEvent('pd-keep', { detail: [`t/${id}.webp`, ...] }))
// They are fetched one by one in the background, never when the player saves data, and never while a board or an opening is running:
// the game says so with  dispatchEvent(new CustomEvent('pd-busy', { detail: true }))
const V = document.currentScript.dataset.v;
if ('serviceWorker' in navigator && isSecureContext) {
  const line = navigator.connection,
    thrifty = () => !!line?.saveData,
    sparing = () => thrifty() || /2g/.test(line?.effectiveType || '');
  const keep = new Set(),
    waiting = new Set();
  let calm = false,
    busy = false,
    timer = 0;
  const post = m => navigator.serviceWorker.ready.then(r => r.active.postMessage(m));
  /** Runs fn once no board has been running for `ms`. */
  const free = (fn, ms) => {
      const job = { fn, ms, t: 0 };
      waiting.add(job);
      if (!busy) start(job);
    },
    start = j => {
      clearTimeout(j.t);
      j.t = setTimeout(() => {
        waiting.delete(j);
        j.fn();
      }, j.ms);
    };
  const quiet = () => {
    if (calm && !busy && !sparing()) {
      post({ type: 'soon' });
      if (keep.size) {
        post({ type: 'keep', urls: [...keep] });
        keep.clear();
      }
    }
  };
  addEventListener('pd-busy', e => {
    if (busy === !!e.detail) return;
    busy = !!e.detail;
    clearTimeout(timer);
    if (busy) {
      waiting.forEach(j => clearTimeout(j.t));
      if (calm) post({ type: 'stop' });
    } else {
      waiting.forEach(start);
      timer = setTimeout(quiet, 3000);
    }
  });
  addEventListener('pd-keep', e => {
    if (Array.isArray(e.detail)) {
      e.detail.forEach(u => keep.add(String(u)));
      if (!busy) {
        clearTimeout(timer);
        timer = setTimeout(quiet, 1000);
      }
    }
  });

  // What this page showed before its worker was there is kept too. It comes from the browser's own memory, so it costs nothing.
  const seen = () => {
    const urls = performance
      .getEntriesByType('resource')
      .map(r => r.name)
      .filter(u => u.startsWith(new URL('a/', location.href).href));
    if (urls.length) navigator.serviceWorker.controller.postMessage({ type: 'keep', urls });
  };

  const go = async () => {
    if (thrifty() && !navigator.serviceWorker.controller) return; // offline play is a megabyte: not for somebody who asked to save data
    if (navigator.serviceWorker.controller) seen();
    navigator.serviceWorker.addEventListener('controllerchange', seen);
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    // A new version waits until it is safe. This page may invite it in only when the page itself
    // is already that version; the worker also checks that no other tab is open.
    const invite = () => reg.waiting && reg.waiting.postMessage({ type: 'take-over', v: V });
    const watch = w =>
      w &&
      w.addEventListener('statechange', () => {
        if (w.state === 'installed') invite();
      });
    invite();
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));

    // Installed apps can stay open for days: look for a new version on return, at most hourly.
    let looked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - looked > 36e5) {
        looked = Date.now();
        reg.update().catch(() => {});
      }
    });
    navigator.serviceWorker.ready.then(() =>
      free(() => {
        calm = true;
        quiet();
      }, 8000),
    );
  };
  const soon = () =>
    free(
      () =>
        go().catch(() => {
          /* the game works without it */
        }),
      1000,
    );
  if (document.readyState === 'complete') soon();
  else addEventListener('load', soon);
}
