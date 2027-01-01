// The built game together with the real server code on an in-memory database, on one port, for tests that go all the way.
// node tests/lib/stand.mjs [port] [built folder]      Without a port, or with 0, it takes a free one and prints it. Without a folder it builds the game first. The sign-in code is always 123456, and no email is sent.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../../site/serve.mjs';
import { freePort } from './free-port.cjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)),
  port = +process.argv[2] || 0,
  /* of the server code, behind the pages */ behind = await freePort();
let dir = process.argv[3];
if (!dir) {
  dir = join(mkdtempSync(join(tmpdir(), 'pd-stand-')), 'v');
  console.log(
    execFileSync(process.execPath, [join(ROOT, 'site/build.mjs')], {
      env: { ...process.env, OUT: dir, SITE_URL: '', APP: '' },
    }).toString(),
  );
}
const back = spawn(process.execPath, [join(ROOT, 'tests/lib/api.mjs')], {
  env: {
    ...process.env,
    PORT: behind,
    SINCE: process.env.SINCE || '2026-01-05',
    WATCHED: process.env.WATCHED || '2026-01-05',
  },
  stdio: 'inherit',
});
process.on('exit', () => back.kill());
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit());
const read = async q => {
  let t = '';
  for await (const c of q) t += c;
  return t;
};
const conf = [dir + '.vercel.json', join(dir, '../vercel.json')].find(f => existsSync(f));
const s = await serve({
  dir: resolve(dir),
  conf,
  port,
  api: async (q, r, path) => {
    if (!path.startsWith('/api/')) return false;
    const h = { ...q.headers };
    delete h.host;
    delete h.connection;
    delete h['content-length'];
    const o = await fetch(`http://localhost:${behind}${q.url}`, {
      method: q.method,
      headers: h,
      body: q.method === 'POST' ? await read(q) : undefined,
    }).catch(() => null);
    if (!o) {
      r.writeHead(503, { 'Content-Type': 'application/json' });
      r.end('{}');
      return true;
    }
    /* not up yet */ const c = o.headers.get('set-cookie');
    r.writeHead(o.status, {
      'Content-Type': 'application/json',
      ...(c && { 'Set-Cookie': c.replace(/; *Secure/i, '') }),
    });
    r.end(await o.text());
    return true;
  },
});
console.log('Ready at ' + s.url);
