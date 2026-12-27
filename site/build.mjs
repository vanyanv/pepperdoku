// Builds ../game into dist/ (and refreshes vercel.json, whose CSP carries the hash of the
// page's inline styles). Usage: node build.mjs
//   SITE_URL=https://example.com   absolute address for share previews; left out when unset
//   OUT=dir                        build somewhere else, leaving dist/ and vercel.json alone
//   RELEASE=text                   forces a new version id even if nothing changed
//   SUPPORT_EMAIL=help@example.com the address on the privacy and support pages, which are left out without it
//   APP=1 OUT=dir API_URL=https://example.com   the files for the iPhone app instead: no installer, no
//                                  offline worker, no bot check, and a CSP in the page itself
// Everything under dist/a/ has its content hash in its name, or in its folder's name where the
// game puts file names together at run time (art, photos).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { makeIcons, stale } from './icons.mjs';
import { DEALT, WATCHED } from './server/shared.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), SRC = join(ROOT, '../game'), OWN = join(ROOT, 'src');
const OUT = process.env.OUT || join(ROOT, 'dist'), TMP = `${OUT}.new`;
const APP = !!process.env.APP, HOST = APP ? new URL(process.env.API_URL || 'http://missing').origin : '';
const SITE = !APP && process.env.SITE_URL ? new URL(process.env.SITE_URL.replace(/\/*$/, '/')).href : '';
const fail = m => { throw new Error(m); };
const hash = (...b) => { const h = createHash('sha256'); for (const x of b) h.update(x).update('\0'); return h.digest('hex').slice(0, 10); };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

if (APP && !process.env.OUT) fail('The app build needs OUT, so it never replaces the website in dist/');
if (APP && !HOST.startsWith('https://')) fail('The app build needs API_URL, the https address of the website');

const files = new Map(); // path in dist -> Buffer
const add = (p, data) => { files.set(p, Buffer.from(data)); return p; };
const addHashed = (name, data) => { const x = extname(name); return add(`a/${name.slice(0, -x.length)}-${hash(data)}${x}`, data); };

/* ---------- read the game: folders and data files get hashed names ---------- */
const swaps = []; // [name in the source, name in dist]
const js = {}; let html = '';
const dirs = {};
for (const f of readdirSync(SRC, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
  const p = join(SRC, f.name);
  if (f.name.startsWith('.') || /\.(mjs|md|txt)$/.test(f.name) || f.name === 'node_modules') continue;
  if (f.name === 'photos') continue; // the real photos stay private: the website shows the painted album instead
  if (f.isDirectory()) {
    const inside = readdirSync(p, { recursive: true }).map(String).filter(n => !/(^|\/)\./.test(n) && statSync(join(p, n)).isFile()).sort();
    const data = inside.map(n => readFileSync(join(p, n)));
    inside.forEach((n, i) => { if (/\.jpe?g$/i.test(n) && data[i].includes('Exif\0\0')) fail(`${f.name}/${n} carries EXIF data, which can include a home location. Strip it first.`); });
    const to = `a/${f.name}-${hash(...inside, ...data)}`;
    dirs[f.name] = inside.map((n, i) => add(`${to}/${n}`, data[i]));
    swaps.push([(f.name === 'album' ? 'photos' : f.name) + '/', to + '/']);
  } else if (f.name === 'index.html') html = readFileSync(p, 'utf8');
  else if (f.name.endsWith('.js')) js[f.name] = readFileSync(p, 'utf8');
  else swaps.push([f.name, addHashed(f.name, readFileSync(p))]);
}
if (!html) fail('No index.html in ' + SRC);
const point = t => swaps.reduce((t, [a, b]) => t.replace(new RegExp(`(["'\`(=])(?:\\./)?${esc(a)}${a.endsWith('/') ? '' : '(?=["\'`)?#])'}`, 'g'), (_, q) => q + b), t);

/* ---------- scripts ---------- */
const built = {};
async function script(name) { // one file per thread or self-loading module; the rest is bundled in
  if (built[name]) return built[name];
  const r = await esbuild.build({
    entryPoints: [join(SRC, name)], bundle: true, write: false, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'warning',
    plugins: [{
      name: 'pepper', setup(b) {
        b.onResolve({ filter: /^\.\/[\w-]+\.js$/ }, a => { const n = a.path.slice(2); return a.kind !== 'entry-point' && alone.has(n) ? { path: './' + built[n].slice(2), external: true } : undefined; });
        b.onLoad({ filter: /\.js$/ }, a => ({ loader: 'js', contents: point(js[a.path.slice(dirname(a.path).length + 1)] ?? fail('Unknown script ' + a.path)).replace(WORKER, (m, a, n, z) => built[n] ? a + built[n] + z : m) }));
      },
    }],
  });
  return built[name] = addHashed(name, r.outputFiles[0].contents);
}
const WORKER = /(new Worker\(\s*["'`])(?:\.\/)?([\w-]+\.js)(["'`])/g;
const alone = new Set(Object.keys(js).filter(n => /import\.meta\.url/.test(js[n]))); // audio.js starts itself as a worker
const workers = new Set(Object.values(js).flatMap(t => [...t.matchAll(WORKER)].map(m => m[2])));
for (const n of [...alone, ...workers]) await script(n);
const entries = [...html.matchAll(/<script\b[^>]*\bsrc="(?:\.\/)?([\w-]+\.js)"/g)].map(m => m[1]);
if (!entries.length) fail('index.html loads no script');
for (const n of entries) await script(n);

/* ---------- fonts and icons ---------- */
const fonts = {};
for (const n of ['bagel-fat-one', 'gabarito']) { fonts[n] = addHashed(n + '.woff2', readFileSync(join(OWN, `fonts/${n}.woff2`))); add(`licences/${n}-OFL.txt`, readFileSync(join(OWN, `fonts/${n}-OFL.txt`))); }
if (!APP && stale()) {
  try { makeIcons(); } catch (e) { if (!existsSync(join(OWN, 'icons/made-from.json'))) throw e; console.warn('! Icons are out of date and could not be remade:', e.message); }
}
const placeholders = Object.entries(JSON.parse(readFileSync(join(OWN, 'icons/made-from.json'), 'utf8'))).filter(([k, v]) => k !== 'maskable' && v === 'placeholder').map(([k]) => k);
const icons = {};
if (!APP) for (const n of readdirSync(join(OWN, 'icons'))) if (/\.(png|jpg)$/.test(n)) icons[n] = addHashed(n, readFileSync(join(OWN, 'icons', n)));
if (!APP) add('mail/pepper.gif', readFileSync(join(OWN, 'mail/pepper.gif'))); // the sign-in email's banner, at an address that never changes
if (!APP) add('manifest.webmanifest', JSON.stringify(JSON.parse(readFileSync(join(OWN, 'manifest.webmanifest'), 'utf8').replace(/\{\{(.+?)\}\}/g, (_, n) => icons[n] ?? fail('No icon ' + n)))));

/* ---------- the page ---------- */
const boot = APP ? '' : addHashed('boot.js', (await esbuild.transform(readFileSync(join(OWN, 'boot.js'), 'utf8'), { minify: true, format: 'iife', target: 'es2022' })).code);
const human = APP ? '' : addHashed('human.js', (await esbuild.build({ entryPoints: [join(OWN, 'human.js')], bundle: true, write: false, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' } })).outputFiles[0].contents); // the bot check, loaded with the sign-in sheet
html = html.replace(/<!--(?!\[)[\s\S]*?-->/g, '')
  .replace(/[ \t]*<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?/g, '')
  .replace(/[ \t]*(?:<link\b[^>]*rel="modulepreload"[^>]*>)+\n?/g, '')
  .replace(/[ \t]*<meta name="claude:[^>]*>\n?/g, '');
html = point(html).replace(/(<script\b[^>]*\bsrc=")(?:\.\/)?([\w-]+\.js)"/g, (_, a, n) => `${a}${built[n]}"`);
const faces = [['Bagel Fat One', 400, 'bagel-fat-one'], ['Gabarito', 500, 'gabarito'], ['Gabarito', 700, 'gabarito']]
  .map(([f, w, n]) => `@font-face{font-family:"${f}";font-weight:${w};font-display:swap;src:url(${fonts[n]}) format("woff2")}`).join('');
let first = true;
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)];
if (!styles.length) fail('index.html has no <style> block');
for (const [whole, css] of styles) {
  const code = (await esbuild.transform((first ? faces : '') + css, { loader: 'css', minify: true, logLevel: 'warning' })).code.trim();
  html = html.replace(whole, () => `<style>${code}</style>`); first = false;
}
const title = /<title>(.*?)<\/title>/.exec(html)?.[1] || 'PepperDoku';
const about = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || 'A cat logic puzzle. Find where Pepper, a fluffy black cat, is napping on every quilt: more than 15,000 levels that keep getting harder, a new nap every day, and endless quilts.';
const head = [
  ...[...new Set([...entries, ...alone])].map(n => `<link rel="modulepreload" href="${built[n]}">`),
  ...Object.values(fonts).map(f => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`),
  `<meta name="pd-dealt" content="${DEALT}">`, `<meta name="pd-watched" content="${WATCHED}">`,
  ...(APP ? [`<meta name="pd-api" content="${HOST}/api/board">`, '<meta name="pd-app" content="1">'] : [
  `<meta name="pd-human" content="${human}">`,
  '<meta name="pd-api" content="api/board">', // switches the leaderboard on
  '<link rel="manifest" href="manifest.webmanifest">',
  `<link rel="icon" type="image/png" sizes="48x48" href="${icons['favicon-48.png']}">`,
  `<link rel="apple-touch-icon" href="${icons['apple-touch-180.png']}">`,
  '<meta name="apple-mobile-web-app-title" content="PepperDoku">',
  html.includes('name="description"') ? '' : `<meta name="description" content="${about}">`,
  '<meta property="og:type" content="website">', '<meta property="og:site_name" content="PepperDoku">',
  `<meta property="og:title" content="${title}">`, `<meta property="og:description" content="${about}">`,
  `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:title" content="${title}">`, `<meta name="twitter:description" content="${about}">`,
  // Share pictures need a full address, so without SITE_URL they are left out.
  ...(SITE ? [`<link rel="canonical" href="${SITE}">`, `<meta property="og:url" content="${SITE}">`, `<meta property="og:image" content="${SITE}${icons['og.jpg']}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', '<meta property="og:image:alt" content="PepperDoku, a cat logic puzzle">', `<meta name="twitter:image" content="${SITE}${icons['og.jpg']}">`] : []),
  ]),
].filter(Boolean).join('\n');
const swSource = APP ? '' : readFileSync(join(OWN, 'sw.js'), 'utf8');
const version = hash(html, head, swSource, boot, process.env.RELEASE || '', ...[...files].flat());
html = html.replace('<style>', () => `${head}\n<style>`);
const sums = (tag, ...pages) => [...new Set(pages.flatMap(t => [...t.matchAll(tag)].map(m => ` 'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)))].join('');
const STYLE = /<style>([\s\S]*?)<\/style>/g, INLINE = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
if (APP) { // no server sends headers inside the app, so the page brings its own policy. Named twice: 'self' has not always covered capacitor: addresses
  const own = "'self' capacitor://localhost";
  const csp = `default-src 'none'; script-src ${own}${sums(INLINE, html)}; worker-src ${own}; style-src ${own} 'unsafe-inline'; style-src-elem ${own}${sums(STYLE, html)}; style-src-attr 'unsafe-inline'; img-src ${own} data: blob:; media-src ${own} blob:; font-src ${own}; connect-src ${own} ${HOST}; base-uri 'none'; form-action 'none'`;
  if (!/<meta charset="utf-8">/.test(html)) fail('index.html has no <meta charset="utf-8"> to put the policy after');
  html = html.replace('<meta charset="utf-8">', m => `${m}\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
} else html = html.replace('</head>', () => `<script defer src="${boot}" data-v="${version}"></script>\n</head>`);
add('index.html', html);

/* ---------- the privacy and support pages: not part of the game's version, so a new sentence there updates nobody's game ---------- */
const pages = [];
if (!APP) for (const n of ['privacy.html', 'support.html']) {
  const from = join(OWN, 'pages', n), mail = process.env.SUPPORT_EMAIL || ''; if (!existsSync(from)) continue;
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(mail)) { if (SITE) fail(`${n} needs SUPPORT_EMAIL, the public address for questions`); console.warn(`! ${n} is left out: SUPPORT_EMAIL is not set`); continue; }
  const page = readFileSync(from, 'utf8').replace(/<!--(?!\[)[\s\S]*?-->/g, '').replaceAll('{{SUPPORT_EMAIL}}', () => mail)
    .replace('<style>', () => `<link rel="icon" type="image/png" sizes="48x48" href="${icons['favicon-48.png']}">\n<style>${faces}`);
  if (/\{\{|\sstyle="|<script/.test(page)) fail(`${n} has a gap that is not filled in, a style attribute or a script`);
  add(n, page); pages.push(page);
}

/* ---------- service worker ---------- */
const album = dirs.album || fail('No painted album'), packs = [...(dirs.levels || fail('No levels/: run build-packs.mjs')), ...(dirs.cards || fail('No cards/')), ...(dirs.chest || fail('No chest/')).filter(p => p.endsWith('.mp4')), ...dirs.art.filter(p => /-loop\.webp$/.test(p) && !/(title|joy|blep|huff)-loop/.test(p))], skip = new Set(Object.entries(icons).filter(([n]) => !['favicon-48.png', 'icon-192.png'].includes(n)).map(([, p]) => p)); // the installer reads the big ones itself
const precache = [...files.keys()].filter(p => (p.startsWith('a/') || p === 'manifest.webmanifest') && !album.includes(p) && !packs.includes(p) && !skip.has(p));
const fill = { VERSION: version, ASSETS: JSON.stringify(precache), PHOTOS: JSON.stringify(album), PHOTOS_ID: hash(...album), PACKS: JSON.stringify(packs), PACKS_ID: hash(...packs) };
if (!APP) add('sw.js', (await esbuild.transform(swSource.replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k] ?? fail('sw.js wants ' + k)), { minify: true, target: 'es2022' })).code);

/* ---------- checks, then write ---------- */
const real = new Set(existsSync(join(SRC, 'photos')) ? readdirSync(join(SRC, 'photos')).filter(n => parseInt(n) <= 11).map(n => hash(readFileSync(join(SRC, 'photos', n)))) : []);
for (const [p, data] of files) if (real.has(hash(data))) fail(`${p} is one of the real photos`);
for (const [p, data] of files) if (/\.(js|html|webmanifest)$/.test(p)) {
  const t = data.toString();
  for (const [, ref] of t.matchAll(/["'`(=](a\/[\w./-]+\.\w+)(?=["'`)])/g)) if (!files.has(ref)) fail(`${p} points at ${ref}, which is not in the build`);
  for (const n of Object.keys(js)) if (new RegExp(`["'\`](\\./)?${esc(n)}["'\`]`).test(t)) fail(`${p} still points at the unhashed ${n}`);
  if (/https?:\/\/fonts\./.test(t)) fail(`${p} still uses Google's font servers`);
}
const release = /VERSION = '([\d.]+)'/.exec(js['game.js'])?.[1], newest = /^## ([\d.]+)/m.exec(readFileSync(join(ROOT, '../CHANGELOG.md'), 'utf8'))?.[1];
if (release !== newest) fail(`game.js says ${release}, CHANGELOG.md says ${newest}`);
if (/<[^>]+\son[a-z]+\s*=\s*"/i.test(html)) console.warn('! index.html has inline event handlers, which the CSP blocks');
const vercel = readFileSync(join(OWN, 'vercel.base.json'), 'utf8')
  .replace('{{STYLE_HASHES}}', () => sums(STYLE, html, ...pages))
  .replace('{{SCRIPT_HASHES}}', () => sums(INLINE, html));
JSON.parse(vercel);
rmSync(TMP, { recursive: true, force: true });
for (const [p, data] of files) { mkdirSync(dirname(join(TMP, p)), { recursive: true }); writeFileSync(join(TMP, p), data); }
rmSync(OUT, { recursive: true, force: true }); renameSync(TMP, OUT);
if (!APP) writeFileSync(process.env.OUT ? `${OUT}.vercel.json` : join(ROOT, 'vercel.json'), vercel);

// The server checks finished levels against the answers alone, so it carries those and not the boards.
const answers = { name: 'answers', setup(b) {
  b.onResolve({ filter: /^answers$/ }, () => ({ path: 'answers', namespace: 'answers' }));
  b.onLoad({ filter: /.*/, namespace: 'answers' }, () => {
    const read = f => JSON.parse(readFileSync(join(SRC, f), 'utf8')), a = read('levels.json').journey.map(l => String(l.s));
    for (let k = 0; existsSync(join(SRC, `levels/${k}.json`)); k++) for (const v of read(`levels/${k}.json`)) { const n = Math.floor(Math.sqrt(v.length)); a.push(v.slice(n * n)); }
    return { loader: 'js', contents: `export default ${JSON.stringify(a.join(' '))}.split(' ')` };
  });
} };
if (!process.env.OUT) await esbuild.build({ entryPoints: [join(ROOT, 'server/entry.js')], bundle: true, plugins: [answers], platform: 'node', external: ['next/headers'], format: 'esm', target: 'node22', minify: true, outfile: join(ROOT, 'fn/server.mjs'), logLevel: 'warning', banner: { js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);" } });

const kb = l => (l.reduce((s, p) => s + files.get(p).length, 0) / 1024).toFixed(0) + ' KB';
console.log(`PepperDoku ${APP ? release + ' for the app' : version}: ${files.size} files, ${kb([...files.keys()])}`);
console.log(`  scripts ${kb([...files.keys()].filter(p => p.endsWith('.js')))}, art ${kb(dirs.art || [])}, album ${kb(album)}, levels ${kb(packs)}, fonts ${kb(Object.values(fonts))}, offline set ${kb(precache)}`);
if (!SITE && !APP) console.log('  SITE_URL is not set: share previews have no picture or address.');
if (placeholders.length && !APP) console.log(`  Plain teal placeholder in use for: ${placeholders.join(', ')} (add src/icon-1024.png, src/og.png and build again)`);
