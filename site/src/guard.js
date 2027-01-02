// Goes into the page itself, before every other script, so it is there even when none of them is. In the minute after a release a script can
// be missing or stuck on its way, and the browser gives up on it for good: a page with a background and two buttons, and no Pepper.
// This asks for the missing files until they are there, starts the game again and, where the browser won't have that, loads the page once more.
// Once, never twice in a row: the mark in sessionStorage goes when the game has started. Nothing is lost, for a game that didn't start has saved nothing.
//   pdMend(['shop', ...], stuck)   the same for scripts that load later (loadModule() in ui/screen-loader.js): true when all their files are there
//   pdReload()                     loads the page again for them, at most once for as long as this tab is open
const FIRST = '{{FIRST}}',
  LATER = '{{LATER}}'; // the scripts of the start; module -> what it needs besides those
const wait = ms => new Promise(f => setTimeout(f, ms)),
  up = () => document.getElementById('app')?.classList.contains('ready');
const once = k => {
  try {
    if (sessionStorage.getItem(k)) return false;
    sessionStorage.setItem(k, '1');
    if (!sessionStorage.getItem(k)) return false;
  } catch {
    return false;
  }
  location.reload();
  return true;
};
const ask = async (u, cache) => {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(u, { cache, signal: c.signal });
    await r.arrayBuffer();
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
};
// A file that was missing for a moment may be remembered as missing for a year. 'reload' asks past that memory, and puts the real file in its place.
const mend = async (files, stuck) =>
  (await Promise.all(files.map(async u => (!stuck && (await ask(u, 'default'))) || ask(u, 'reload')))).every(Boolean);

let busy = false,
  hung = false,
  note = null;
const bad = new Set();
const tell = () => {
  // only after everything else has failed
  if (note || up() || !document.body) return;
  note = document.createElement('button');
  note.textContent = 'PepperDoku did not load. Tap to try again.';
  note.onclick = () => location.reload();
  note.style.cssText =
    'position:fixed;left:50%;top:45%;translate:-50% -50%;z-index:99;width:min(80vw,320px);padding:20px;border:0;background:#fff4e2;color:#0f0d0e;font:700 18px/1.3 Anybody,sans-serif;cursor:pointer';
  document.body.append(note);
};
/** The same script once more. Browsers that remember a failed module say no at once. */
const again = s =>
  new Promise(f => {
    const n = document.createElement('script');
    for (const { name, value } of s.attributes) n.setAttribute(name, value);
    n.onload = n.onerror = f;
    setTimeout(f, 8000);
    s.replaceWith(n);
  });
const newer = async () => {
  try {
    const v = /data-v="?(\w+)/.exec(
      await (await fetch('./', { cache: 'no-store', signal: AbortSignal.timeout?.(8000) })).text(),
    )?.[1];
    return !!v && v !== document.querySelector('script[data-v]')?.dataset.v;
  } catch {
    return false;
  }
};
async function rescue(stuck = false) {
  hung = stuck;
  if (busy || up()) return;
  busy = true;
  for (let n = 0; n < 30 && !up(); n++) {
    const all = await mend(hung ? FIRST.filter(u => !came(u)) : FIRST, hung);
    if (up()) break;
    if (all && !hung) {
      const s = document.querySelector('script[type=module][src]');
      if (s) await again(s);
      await wait(50);
      if (up()) break;
    }
    if ((all || (n && (await newer()))) && !up() && once('pd-again')) return;
    if (all || n > 2) tell();
    await wait([300, 700, 1500, 3000, 5000][n] || 10000);
  }
  busy = false;
}
const came = u => performance.getEntriesByName(new URL(u, location.href).href).some(e => e.responseEnd);

addEventListener(
  'error',
  e => {
    const s = e.target;
    if (s?.tagName !== 'SCRIPT' || (up() && s.type === 'module')) return;
    if (s.type === 'module') rescue();
    else if (!bad.has(s.src)) {
      bad.add(s.src);
      (async () => {
        for (const ms of [500, 3000, 10000]) {
          await wait(ms);
          if (await mend([s.src])) return again(s);
        }
      })();
    } // boot.js: only offline play waits for it
  },
  true,
);
// Stuck: for six seconds not one more script has come in, on a line that isn't known to be slow.
let quiet = 0,
  had = -1;
const patience = /2g/.test(navigator.connection?.effectiveType || '') ? 20 : 6;
const watch = setInterval(() => {
  if (up()) {
    clearInterval(watch);
    note?.remove();
    try {
      sessionStorage.removeItem('pd-again');
    } catch {}
    return;
  }
  if (document.hidden || busy) return;
  const n = FIRST.filter(came).length;
  if (n !== had) {
    had = n;
    quiet = 0;
  } else if (++quiet >= patience && n < FIRST.length) {
    quiet = 0;
    rescue(true);
  }
}, 1000);
addEventListener('online', () => {
  if (!up()) rescue();
});

const asked = {};
window.pdMend = (names, stuck) =>
  (asked[names] ??= (async () => {
    const files = [...new Set(names.flatMap(n => LATER[n] || []))];
    for (const ms of [0, 700, 1500, 3000]) {
      await wait(ms);
      if (await mend(files, stuck)) return true;
      if (!navigator.onLine) break;
    }
    return false;
  })().finally(() => {
    delete asked[names];
  }));
window.pdReload = () => once('pd-again-later');
