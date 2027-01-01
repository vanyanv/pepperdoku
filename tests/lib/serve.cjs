// A page server for the board tests: ../game as it is, on a port of its own. U=address uses a server that is already running.
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  ROOT = path.join(__dirname, '../../game');
const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  json: 'application/json',
  css: 'text/css',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
  woff2: 'font/woff2',
};
exports.serve = port =>
  process.env.U
    ? { url: process.env.U, close() {} }
    : (() => {
        const s = http
          .createServer((q, r) => {
            const p = path.join(
              ROOT,
              path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'),
            );
            let b;
            try {
              if (!p.startsWith(ROOT)) throw 0;
              b = fs.readFileSync(p);
            } catch {
              r.writeHead(404);
              return r.end();
            }
            r.writeHead(200, {
              'Content-Type': TYPES[p.split('.').pop()] || 'application/octet-stream',
              'Cache-Control': 'no-cache',
            });
            r.end(b);
          })
          .listen(port);
        return { url: `http://localhost:${port}/`, close: () => s.close() };
      })();
/** A save of a player who has seen every letter and is past the first lesson, unless the test says otherwise. */
exports.save = (o = {}) =>
  JSON.stringify({
    seen: '99.0.0',
    age: { ok: true, under: 0 },
    join: { lvl: true, rare: 9, day: '' },
    lvl: 9000,
    stars: { 0: 3 },
    ...o,
  });
/** Runs in the page: hands the test the same engine and screens the page uses. */
exports.boot = async () => {
  window.E = (await import('/state/game.js')).E;
  window.ui = await import('/ui/screens.js');
  await ui.lazy('play');
  await E.ready();
};
/** Runs in the page: the first level from `from` on with a board of n by n. */
exports.sized = async ([n, from]) => {
  for (let i = from; i < from + 900; i++) {
    if (E.levelInfo(i).n === undefined) {
      E.play(i);
      await new Promise(r => setTimeout(r, 400));
      E.quit();
    }
    if (E.levelInfo(i).n === n) return i;
  }
  return -1;
};
