// A stand-in for Vercel's static hosting, for the tests. serve({ dir, conf }) serves a built folder with the headers of its vercel.json.
// By itself: node serve.mjs [folder] [port]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';

export const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
/** api(request, response, path) may answer by itself and return true. */
export async function serve({ dir, conf, port = 0, api }) {
  const s = { dir, stall: 0, missing: [], asked: [], bytes: 0 },
    sockets = new Set(),
    zipped = new Map();
  let rules = [],
    routes = [],
    server;
  s.use = (d, c) => {
    s.dir = d;
    const v = c ? JSON.parse(readFileSync(c, 'utf8')) : { headers: [] };
    routes = (v.rewrites || []).map(w => [new RegExp(`^${w.source}$`), w.destination]);
    rules = v.headers.map(h => [new RegExp(`^${h.source}$`), h.headers]);
  };
  s.use(dir, conf);
  s.start = () =>
    new Promise(done => {
      server = createServer(async (q, r) => {
        const path = decodeURIComponent(new URL(q.url, 'http://x').pathname),
          at = p => join(s.dir, normalize(p)),
          to = routes.find(([re]) => re.test(path));
        let file = at(path.endsWith('/') ? path + 'index.html' : path);
        if (to && !existsSync(file)) file = at(path.replace(...to)); // a file comes before a rewrite, as on Vercel
        s.asked.push(path);
        for (const [re, hs] of rules) if (re.test(path)) for (const { key, value } of hs) r.setHeader(key, value);
        if (path === '/' && s.stall) await new Promise(f => setTimeout(f, s.stall));
        if (api && (await api(q, r, path))) return;
        if (!existsSync(file) || !statSync(file).isFile()) {
          s.missing.push(path);
          r.removeHeader('Cache-Control');
          r.writeHead(404);
          return r.end('Not found');
        }
        const x = extname(file),
          data = readFileSync(file),
          tag = `"${createHash('md5').update(data).digest('hex')}"`;
        r.setHeader('Content-Type', TYPES[x] || 'application/octet-stream');
        r.setHeader('ETag', tag);
        if (q.headers['if-none-match'] === tag) {
          r.writeHead(304);
          return r.end();
        }
        if (/^\.(html|js|css|json|webmanifest|txt|svg)$/.test(x) && /\bbr\b/.test(q.headers['accept-encoding'] || '')) {
          if (!zipped.has(tag))
            zipped.set(tag, brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }));
          r.setHeader('Content-Encoding', 'br');
          r.setHeader('Vary', 'Accept-Encoding');
          return r.end(zipped.get(tag));
        }
        const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || '');
        r.setHeader('Accept-Ranges', 'bytes');
        if (m && +m[1] < data.length) {
          const to = m[2] ? Math.min(+m[2], data.length - 1) : data.length - 1;
          r.writeHead(206, { 'Content-Range': `bytes ${m[1]}-${to}/${data.length}` });
          return r.end(data.subarray(+m[1], to + 1));
        }
        r.end(data);
      }).on('connection', c => {
        sockets.add(c);
        c.on('close', () => {
          sockets.delete(c);
          s.bytes += c.bytesWritten;
        });
      });
      server.listen(port, '127.0.0.1', () => {
        port = server.address().port;
        s.url = `http://127.0.0.1:${port}/`;
        done();
      });
    });
  s.stop = () =>
    server.listening
      ? new Promise(done => {
          server.close(done);
          server.closeAllConnections();
        })
      : Promise.resolve();
  s.sent = () => {
    let n = s.bytes;
    for (const c of sockets) n += c.bytesWritten;
    return n;
  };
  await s.start();
  return s;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] || fileURLToPath(new URL('dist', import.meta.url))),
    conf = [dir + '.vercel.json', join(dir, '../vercel.json')].find(existsSync);
  const s = await serve({ dir, conf, port: +process.argv[3] || 8140 });
  console.log(`${dir} at ${s.url}`);
}
