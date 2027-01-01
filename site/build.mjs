// Builds ../game into dist/ (and refreshes vercel.json, whose CSP carries the hashes of the
// pages' inline styles and scripts). Usage: node build.mjs
//   SITE_URL=https://example.com   absolute address for share previews. Without it the ones under /s/ start with a slash, and chat apps show no picture
//   OUT=dir                        build somewhere else, leaving dist/, fn/ and vercel.json alone
//   GAME=dir                       build that folder instead of ../game
//   RELEASE=text                   forces a new version id even if nothing changed
//   SUPPORT_EMAIL=help@example.com the address on the privacy and support pages, which are left out without it
//   APP=1 OUT=dir API_URL=https://example.com   the files for the iPhone app instead: no installer, no
//                                  offline worker, no bot check, and a CSP in the pages themselves
//
// What it expects of the game's folder
//   index.html          links its style sheets, which are put into the page, and starts with one module script.
//                       A module that the first screen loads by itself can be named with <link rel="modulepreload" href="x.js">.
//   *.js                flat. What main.js imports loads at once, what it import()s becomes a file of its own.
//   a folder            goes along as it is, under a name with a hash. A folder with an index.html is a page shown in a frame.
//   b-*.webp            the poses. Like the folders, these may be put together at run time: `b-${name}.webp`.
// Everything under dist/a/ has its content hash in its name, or in its folder's name where the
// game puts file names together at run time. So folder names have to be written with their slash: `l/${id}.webp`.
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, extname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { makeIcons, stale } from './icons.mjs';
import { DAY, stale as oldPictures, things } from './og.mjs';
import { DEALT, WATCHED } from './server/shared.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url)),
  SRC = realpathSync(process.env.GAME || join(ROOT, '../game')),
  OWN = join(ROOT, 'src');
const OUT = process.env.OUT || join(ROOT, 'dist'),
  TMP = `${OUT}.new`;
const APP = !!process.env.APP,
  HOST = APP ? new URL(process.env.API_URL || 'http://missing').origin : '';
const SITE = !APP && process.env.SITE_URL ? new URL(process.env.SITE_URL.replace(/\/*$/, '/')).href : '';
const fail = m => {
  throw new Error(m);
};
const hash = (...b) => {
  const h = createHash('sha256');
  for (const x of b) h.update(x).update('\0');
  return h.digest('hex').slice(0, 10);
};
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

if (APP && !process.env.OUT) fail('The app build needs OUT, so it never replaces the website in dist/');
if (APP && !HOST.startsWith('https://')) fail('The app build needs API_URL, the https address of the website');

const files = new Map(); // path in dist -> Buffer
const add = (p, data) => {
  files.set(p, Buffer.from(data));
  return p;
};
const addHashed = (name, data) => {
  const x = extname(name);
  return add(`a/${name.slice(0, -x.length)}-${hash(data)}${x}`, data);
};
const bare = t => t.replace(/<!--(?!\[)[\s\S]*?-->/g, '');
const STYLE = /<style>([\s\S]*?)<\/style>/g,
  INLINE = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
const sums = (tag, ...pages) =>
  [
    ...new Set(
      pages.flatMap(t =>
        [...t.matchAll(tag)].map(m => ` 'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`),
      ),
    ),
  ].join('');

/* ---------- read the game: folders and data files get hashed names ---------- */
const swaps = []; // [name in the source, name in dist]
const js = {},
  css = {},
  dirs = {},
  frames = [];
let html = '';
const clean = (n, data) => {
  if (/\.jpe?g$/i.test(n) && data.includes('Exif\0\0'))
    fail(`${n} carries EXIF data, which can include a home location. Strip it first.`);
  return data;
};
const KINDS = 'webp|mp4|webm|avif|mp3|jpg|png|gif|svg',
  MEDIA = new RegExp(`\\.(?:${KINDS})$`);
const folder = (name, inside, data) => {
  const to = `a/${name}-${hash(...inside, ...data)}`;
  dirs[name] = inside.map((n, i) => add(`${to}/${n}`, data[i]));
  return to + '/';
};
const listed = readdirSync(SRC, { withFileTypes: true })
  .filter(
    f => !f.name.startsWith('.') && !/\.(mjs|md|txt|py)$/.test(f.name) && !['node_modules', 'photos'].includes(f.name),
  ) // the real photos stay private: the website shows the painted album instead
  .sort((a, b) => (a.name < b.name ? -1 : 1));
const poses = listed.filter(f => f.isFile() && /^b-[\w-]+\.webp$/.test(f.name)).map(f => f.name);
if (poses.length)
  swaps.push([
    'b-',
    folder(
      'b',
      poses,
      poses.map(n => readFileSync(join(SRC, n))),
    ) + 'b-',
  ]);
const later = []; // pages in frames, once the names of everything they use are known
for (const { name, isDir } of listed.map(f => ({ name: f.name, isDir: f.isDirectory() }))) {
  const p = join(SRC, name);
  if (poses.includes(name)) continue;
  if (isDir) {
    const inside = readdirSync(p, { recursive: true })
      .map(String)
      .filter(n => !/(^|\/)\./.test(n) && !/\.(mjs|md|py)$/.test(n) && statSync(join(p, n)).isFile())
      .sort();
    if (!inside.length) continue;
    const data = inside.map(n => clean(`${name}/${n}`, readFileSync(join(p, n))));
    if (inside.includes('index.html')) {
      later.push([name, inside, data]);
      continue;
    }
    swaps.push([(name === 'album' ? 'photos' : name) + '/', folder(name, inside, data)]);
  } else if (name === 'index.html') html = readFileSync(p, 'utf8');
  else if (name.endsWith('.js')) js[name] = readFileSync(p, 'utf8');
  else if (name.endsWith('.css')) css[name] = readFileSync(p, 'utf8');
  else swaps.push([name, addHashed(name, clean(name, readFileSync(p)))]);
}
if (!html) fail('No index.html in ' + SRC);
const pattern = a =>
  new RegExp(
    a === 'b-'
      ? `(["'\`(=])(?:\\./)?b-(?=(?:[\\w-]+|\\$\\{[^\`"']+?\\})\\.webp)`
      : `(["'\`(=])(?:\\./)?${esc(a)}${a.endsWith('/') ? '' : '(?=["\'`)?#])'}`,
    'g',
  );
const pointers = swaps.map(([a, b]) => [pattern(a), b]);
const point = t => pointers.reduce((t, [re, b]) => t.replace(re, (_, q) => q + b), t);
const pointJs = t =>
  pointers.reduce(
    (t, [re, b]) => t.replace(re, (m, q, at) => (/["'`]/.test(q) || t.slice(at - 3, at + 1) === 'url(' ? q + b : m)),
    t,
  ); // in a script (t/3) is a sum

const built = {},
  preload = new Set(),
  WORKER = /(new Worker\(\s*["'`])(?:\.\/)?([\w-]+\.js)(["'`])/g;
const alone = new Set(Object.keys(js).filter(n => /import\.meta\.url/.test(js[n]))); // audio.js starts itself as a worker, so it can't be mixed with others
const workers = new Set(Object.values(js).flatMap(t => [...t.matchAll(WORKER)].map(m => m[2])));

/* ---------- pages in a frame: they keep their folder, so their own relative addresses go on working ---------- */
const plugin = {
  name: 'pepper',
  setup(b) {
    b.onResolve({ filter: /^\.\/[\w-]+\.js$/ }, a => {
      const n = a.path.slice(2);
      return a.kind !== 'entry-point' && dirname(a.importer) === SRC && alone.has(n)
        ? { path: './' + built[n].slice(2), external: true }
        : undefined;
    });
    b.onLoad({ filter: /\.js$/ }, a => {
      const n = basename(a.path),
        mine = dirname(a.path) === SRC;
      return {
        loader: 'js',
        contents: mine
          ? pointJs(js[n] ?? fail('Unknown script ' + a.path)).replace(WORKER, (m, a, n, z) =>
              built[n] ? a + built[n] + z : m,
            )
          : readFileSync(a.path, 'utf8'),
      };
    });
  },
};
const OPTIONS = {
  bundle: true,
  write: false,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none',
  logLevel: 'warning',
  plugins: [plugin],
};
const styled = async (code, base = '') =>
  (
    await esbuild.transform(code, { loader: 'css', minify: true, logLevel: 'warning', sourcefile: base || 'style' })
  ).code.trim();
for (const [name, inside, data] of later) {
  const at = n => data[inside.indexOf(n)]?.toString(),
    used = new Set(['index.html']);
  let page = bare(at('index.html'));
  const near = u => posix.normalize(u); // an address as the page has it, inside the folder
  for (const [whole, sheet] of [...page.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^":]+)"[^>]*>/g)]) {
    const n = near(sheet);
    if (at(n) == null) fail(`${name}/index.html links ${sheet}, which is not in its folder`);
    page = page.replace(whole, () => `<style>${at(n)}</style>`);
    used.add(n);
  }
  const up = t =>
    t
      .replace(/(["'`(=])\.\.\/([\w-]+\.\w+)(?=["'`)?#])/g, (m, q, n) => {
        const to = swaps.find(([a]) => a === n)?.[1];
        return to ? `${q}../${to.slice(2)}` : m;
      })
      .replace(/(["'`(=])\.\.\/([\w-]+\/)/g, (m, q, n) => {
        const to = swaps.find(([a]) => a === n)?.[1];
        return to ? `${q}../${to.slice(2)}` : m;
      });
  for (const [whole, code] of [...page.matchAll(STYLE)]) {
    const min = await styled(up(code));
    page = page.replace(whole, () => `<style>${min}</style>`);
  }
  for (const [whole, code] of [...page.matchAll(INLINE)]) {
    const module = /type="module"/.test(whole.slice(0, whole.indexOf('>'))),
      type = /<script\b[^>]*type="(?!module|text\/javascript)/.test(whole);
    if (type) continue; // data, not a script
    const min = (
      await esbuild.transform(up(code), {
        minify: true,
        target: 'es2022',
        format: module ? 'esm' : undefined,
        legalComments: 'none',
      })
    ).code
      .trim()
      .replace(/<\/script/gi, '<\\/script');
    page = page.replace(whole, () => `<script${module ? ' type="module"' : ''}>${min}</script>`);
  }
  for (const [, src] of [...page.matchAll(/<script\b[^>]*\bsrc="([^":]+\.js)"/g)]) {
    const n = near(src),
      from = n.startsWith('../')
        ? fail(`${name}/index.html starts ${src} from outside its folder`)
        : join(SRC, name, n);
    data[inside.indexOf(n)] = Buffer.from(
      up((await esbuild.build({ ...OPTIONS, entryPoints: [from] })).outputFiles[0].text),
    );
    used.add(n);
  }
  if (/\son[a-z]+\s*=\s*"/i.test(page.replace(INLINE, '')))
    console.warn(`! ${name}/index.html has inline event handlers, which the CSP blocks`);
  if (APP) page = policed(page, name + '/index.html', `media-src 'self' capacitor://localhost blob:`);
  data[inside.indexOf('index.html')] = Buffer.from(page);
  const keep = inside
    .map((n, i) => i)
    .filter(
      i =>
        inside[i] === 'index.html' ||
        !/\.(css|js)$/.test(inside[i]) ||
        (used.has(inside[i]) && inside[i].endsWith('.js')),
    );
  const to = folder(
    name,
    keep.map(i => inside[i]),
    keep.map(i => data[i]),
  );
  frames.push({ name, dir: to, page });
  swaps.push([name + '/', to]);
  pointers.push([pattern(name + '/'), to]);
}

/* ---------- the app's own policy: no server sends headers there. Named twice: 'self' has not always covered capacitor: addresses ---------- */
function policed(page, what, media, more = '') {
  const own = "'self' capacitor://localhost";
  const csp = `default-src 'none'; script-src ${own}${sums(INLINE, page)}; worker-src ${own}; style-src ${own} 'unsafe-inline'; style-src-elem ${own}${sums(STYLE, page)}; style-src-attr 'unsafe-inline'; img-src ${own} data: blob:; ${media}; font-src ${own}; connect-src ${own}${more ? ` ${HOST}; frame-src ${own}` : ''}; base-uri 'none'; form-action 'none'`;
  const mark = /<meta charset="utf-8"\s*\/?>/i;
  if (!mark.test(page)) fail(`${what} has no <meta charset="utf-8"> to put the policy after`);
  return page.replace(mark, m => `${m}<meta http-equiv="Content-Security-Policy" content="${csp}">`);
}

/* ---------- scripts ---------- */
const inAlone = {};
for (const n of [...alone, ...workers])
  if (!built[n]) {
    // one file each, with everything it needs inside
    const r = await esbuild.build({ ...OPTIONS, entryPoints: [join(SRC, n)], metafile: true });
    inAlone[n] = Object.keys(r.metafile.inputs).map(p => basename(p));
    built[n] = addHashed(n, r.outputFiles[0].contents);
  }
const entries = [...html.matchAll(/<script\b[^>]*\bsrc="(?:\.\/)?([\w-]+\.js)"/g)].map(m => m[1]);
if (!entries.length) fail('index.html loads no script');
const early = [...html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="(?:\.\/)?([\w-]+\.js)"/g)].map(m => m[1]);
let chunks = [];
const parts = {}; // parts: what a script that loads later needs besides the scripts of the start
{
  const r = await esbuild.build({
    ...OPTIONS,
    entryPoints: entries.map(n => join(SRC, n)),
    splitting: true,
    metafile: true,
    absWorkingDir: SRC,
    outdir: join(SRC, 'a'),
    entryNames: '[name]-[hash]',
    chunkNames: '[name]-[hash]',
  });
  for (const f of r.outputFiles) add('a/' + basename(f.path), f.contents);
  const outs = Object.fromEntries(Object.entries(r.metafile.outputs).map(([p, o]) => ['a/' + basename(p), o]));
  chunks = Object.keys(outs);
  for (const [p, o] of Object.entries(outs)) if (o.entryPoint) built[basename(o.entryPoint)] = p;
  const all = new Set(Object.keys(r.metafile.inputs).map(p => basename(p)));
  for (const n of alone) {
    const twice = inAlone[n].filter(x => x !== n && all.has(x));
    if (all.has(n) || twice.length)
      fail(
        `${n} starts itself as a worker, so ${twice.join(', ') || 'it'} would be in the game twice. It may only import what nobody else does.`,
      );
  }
  const follow = p => {
    if (preload.has(p)) return;
    preload.add(p);
    for (const i of outs[p]?.imports || []) if (i.kind === 'import-statement') follow('a/' + basename(i.path));
  };
  for (const n of [...entries, ...early])
    follow(built[n] ?? fail(`index.html wants ${n} early, but it is not a file of its own`));
  const reach = (p, to = new Set()) => {
    if (!preload.has(p) && !to.has(p)) {
      to.add(p);
      for (const i of outs[p]?.imports || [])
        if (i.kind === 'import-statement' && !i.external) reach('a/' + basename(i.path), to);
    }
    return [...to];
  };
  for (const [p, o] of Object.entries(outs))
    if (o.entryPoint && !preload.has(p)) parts[basename(o.entryPoint, '.js')] = reach(p);
  const lost = Object.keys(js).filter(n => !all.has(n) && !Object.values(inAlone).flat().includes(n));
  if (lost.length) console.log(`  not used by the page, so not in it: ${lost.join(', ')}`);
}

/* ---------- fonts and icons ---------- */
const fonts = swaps.filter(([a]) => a.endsWith('.woff2'));
for (const [n] of fonts) {
  const l = n.replace('.woff2', '-OFL.txt'),
    p = join(OWN, 'fonts', l);
  if (!existsSync(p)) fail(`${n} has no licence. Put it in site/src/fonts/${l}`);
  add(`licences/${l}`, readFileSync(p));
}
const WORDS = fonts.find(([n]) => n === 'anybody.woff2')?.[1] ?? fail('The game has no anybody.woff2');
if (!APP && stale()) {
  try {
    makeIcons();
  } catch (e) {
    if (!existsSync(join(OWN, 'icons/made-from.json'))) throw e;
    console.warn('! Icons are out of date and could not be remade:', e.message);
  }
}
const placeholders = Object.entries(JSON.parse(readFileSync(join(OWN, 'icons/made-from.json'), 'utf8')))
  .filter(([k, v]) => k !== 'maskable' && v === 'placeholder')
  .map(([k]) => k);
const icons = {};
if (!APP)
  for (const n of readdirSync(join(OWN, 'icons')))
    if (/\.(png|jpg)$/.test(n)) icons[n] = addHashed(n, readFileSync(join(OWN, 'icons', n)));
if (!APP)
  for (const n of readdirSync(join(OWN, 'mail')))
    if (/\.(gif|jpg|png)$/.test(n)) add(`mail/${n}`, clean(n, readFileSync(join(OWN, 'mail', n)))); // the emails' pictures, at addresses that never change
if (!APP)
  add(
    'manifest.webmanifest',
    JSON.stringify(
      JSON.parse(
        readFileSync(join(OWN, 'manifest.webmanifest'), 'utf8').replace(
          /\{\{(.+?)\}\}/g,
          (_, n) => icons[n] ?? fail('No icon ' + n),
        ),
      ),
    ),
  );

/* ---------- the page ---------- */
const boot = APP
  ? ''
  : addHashed(
      'boot.js',
      (
        await esbuild.transform(readFileSync(join(OWN, 'boot.js'), 'utf8'), {
          minify: true,
          format: 'iife',
          target: 'es2022',
        })
      ).code,
    );
const human = APP
  ? ''
  : addHashed(
      'human.js',
      (
        await esbuild.build({
          entryPoints: [join(OWN, 'human.js')],
          bundle: true,
          write: false,
          minify: true,
          format: 'esm',
          target: 'es2022',
          legalComments: 'none',
          logLevel: 'warning',
          define: { 'process.env.NODE_ENV': '"production"' },
        })
      ).outputFiles[0].contents,
    ); // the bot check, loaded with the sign-in sheet
html = bare(html)
  .replace(/[ \t]*<link\b[^>]*rel="modulepreload"[^>]*>\n?/g, '')
  .replace(
    /[ \t]*<link\b[^>]*rel="preload"[^>]*as="font"[^>]*>\n?|[ \t]*<link\b[^>]*as="font"[^>]*rel="preload"[^>]*>\n?/g,
    '',
  )
  .replace(/[ \t]*<meta name="claude:[^>]*>\n?/g, '');
{
  // every style sheet goes into the page, in order: one request less before the first paint, and never a page without its look
  let sheets = '';
  html = html.replace(
    /[ \t]*(?:<link\b(?=[^>]*rel="stylesheet")[^>]*href="(?:\.\/)?([^"]+)"[^>]*>|<style>([\s\S]*?)<\/style>)\n?/g,
    (_, n, own) => {
      sheets += (n ? (css[n] ?? fail(`index.html links ${n}, which is not in the game`)) : own) + '\n';
      return '';
    },
  );
  if (!sheets.trim()) fail('index.html has no style');
  const extra = Object.keys(css).filter(n => !sheets.includes(css[n]));
  if (extra.length) console.warn(`! No page links ${extra.join(', ')}`);
  const code = await styled(point(sheets));
  html = html.replace('</head>', () => `<style>${code}</style>\n</head>`);
}
if (!APP) {
  // the script that helps when others don't come. In the app they are always there
  const code = (
    await esbuild.transform(
      readFileSync(join(OWN, 'guard.js'), 'utf8')
        .replace("'{{FIRST}}'", () => JSON.stringify([...preload]))
        .replace("'{{LATER}}'", () => JSON.stringify(parts)),
      { minify: true, format: 'iife', target: 'es2022' },
    )
  ).code.trim();
  html = html.replace(/(<meta charset="utf-8"\s*\/?>)/i, (_, m) => `${m}\n<script>${code}</script>`);
}
html = point(html).replace(/(<script\b[^>]*\bsrc=")(?:\.\/)?([\w-]+\.js)"/g, (_, a, n) => `${a}${built[n]}"`);
const title = /<title>(.*?)<\/title>/.exec(html)?.[1] || 'PepperDoku';
const about =
  /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ||
  'No ads. Real players only. Levels that never repeat. A free cat logic puzzle: find where Pepper, a fluffy black cat, is napping on every board, more than 15,000 of them.';
const head = [
  `<link rel="preload" href="${WORDS}" as="font" type="font/woff2" crossorigin>`,
  ...[...preload].map(p => `<link rel="modulepreload" href="${p}">`),
  `<meta name="pd-dealt" content="${DEALT}">`,
  `<meta name="pd-watched" content="${WATCHED}">`,
  ...(APP
    ? [`<meta name="pd-api" content="${HOST}/api/board">`, '<meta name="pd-app" content="1">']
    : [
        `<meta name="pd-human" content="${human}">`,
        /@/.test(process.env.SUPPORT_EMAIL || '') ? '<meta name="pd-pages" content="1">' : '', // the privacy and support pages are there
        '<meta name="pd-api" content="api/board">', // switches the leaderboard on
        process.env.DUEL === '0' ? '' : '<meta name="pd-duel" content="1">', // 1v1. DUEL=0 leaves it out, here and on the server
        '<link rel="manifest" href="manifest.webmanifest">',
        `<link rel="icon" type="image/png" sizes="48x48" href="${icons['favicon-48.png']}">`,
        `<link rel="apple-touch-icon" href="${icons['apple-touch-180.png']}">`,
        '<meta name="apple-mobile-web-app-title" content="PepperDoku">',
        '<meta name="apple-mobile-web-app-capable" content="yes">',
        '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">', // from the Home Screen of an iPhone the game reaches up under the clock, so a film fills the screen
        html.includes('name="description"') ? '' : `<meta name="description" content="${about}">`,
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="PepperDoku">',
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:description" content="${about}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${title}">`,
        `<meta name="twitter:description" content="${about}">`,
        // Share pictures need a full address, so without SITE_URL they are left out.
        ...(SITE
          ? [
              `<link rel="canonical" href="${SITE}">`,
              `<meta property="og:url" content="${SITE}">`,
              `<meta property="og:image" content="${SITE}${icons['og.jpg']}">`,
              '<meta property="og:image:width" content="1200">',
              '<meta property="og:image:height" content="630">',
              '<meta property="og:image:alt" content="PepperDoku, a cat logic puzzle">',
              `<meta name="twitter:image" content="${SITE}${icons['og.jpg']}">`,
            ]
          : []),
      ]),
]
  .filter(Boolean)
  .join('\n');
// Search engines: the page may be found, the server's answers with players' names in them may not.
if (!APP) add('robots.txt', `User-agent: *\nDisallow: /api/\n${SITE ? `\nSitemap: ${SITE}sitemap.xml\n` : ''}`);
if (SITE)
  add(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc></url>\n</urlset>\n`,
  );
const swSource = APP ? '' : readFileSync(join(OWN, 'sw.js'), 'utf8');
const version = hash(
  html,
  head,
  swSource,
  boot,
  process.env.RELEASE || '',
  ...[...files].filter(([p]) => !p.startsWith('mail/')).flat(),
);
html = html.replace('<style>', () => `${head}\n<style>`);
if (!/<head>[\s\S]*<meta charset="utf-8">/i.test(html)) fail('index.html has no <meta charset="utf-8">');
if (APP) html = policed(html, 'index.html', `media-src 'self' capacitor://localhost blob:`, HOST);
else html = html.replace('</head>', () => `<script defer src="${boot}" data-v="${version}"></script>\n</head>`);
add('index.html', html);

/* ---------- the privacy and support pages: not part of the game's version, so a new sentence there updates nobody's game ---------- */
const pages = [],
  face = `@font-face{font-family:Anybody;font-weight:400 900;font-stretch:50% 150%;font-display:swap;src:url(${WORDS}) format("woff2")}`;
if (!APP)
  for (const n of ['privacy.html', 'support.html']) {
    const from = join(OWN, 'pages', n),
      mail = process.env.SUPPORT_EMAIL || '';
    if (!existsSync(from)) continue;
    if (!/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(mail)) {
      console.warn(`! ${n} is left out: SUPPORT_EMAIL is not set`);
      continue;
    }
    const page = bare(readFileSync(from, 'utf8'))
      .replaceAll('{{SUPPORT_EMAIL}}', () => mail)
      .replace(
        '<style>',
        () => `<link rel="icon" type="image/png" sizes="48x48" href="${icons['favicon-48.png']}">\n<style>${face}`,
      );
    if (/\{\{|\sstyle="|<script/.test(page))
      fail(`${n} has a gap that is not filled in, a style attribute or a script`);
    add(n, page);
    pages.push(page);
  }

/* ---------- the rules and the list of cards, which the server and this build use too: they have to work without a page ---------- */
const rules = {};
for (const n of ['packs.js', 'cards.js', 'data.js'])
  if (js[n])
    Object.assign(
      rules,
      await import(pathToFileURL(join(SRC, n)).href).catch(e =>
        fail(`${n} has to load on the server too: ${e.message}`),
      ),
    );

/* ---------- shared links: /s/<id> has the preview for one card, outfit or kind of game, since chat apps run no script, and then opens the game right there ----------
   Not part of the game's version either, and never kept offline: sw.js answers for them. The pictures come from og.mjs. Without SITE_URL their addresses have no host. */
const shared = [],
  forward = APP
    ? ''
    : (
        await esbuild.transform(readFileSync(join(OWN, 'go.js'), 'utf8'), {
          minify: true,
          format: 'iife',
          target: 'es2020',
        })
      ).code.trim();
if (!APP && rules.LIST) {
  const all = things(rules),
    text = t => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'),
    base = SITE || '/',
    look = await styled(readFileSync(join(OWN, 'go.css'), 'utf8')),
    go = `/s/go.js?v=${hash(forward)}`;
  const late = oldPictures(all, SRC);
  if (late.length)
    console.warn(`! ${late.length} share pictures are out of date (${late.slice(0, 5).join(', ')}). Run node og.mjs`);
  add('s/go.js', forward);
  for (const [id, t] of all) {
    const pic = join(OWN, 'og', id + '.jpg');
    if (!existsSync(pic)) fail(`/s/${id} has no picture. Run node og.mjs`);
    if (rules.kin(rules.item(id) || {})) fail(`${id} is family, and a page would give it away`);
    const data = clean(pic, readFileSync(pic)),
      at = `s/${id}.jpg?v=${hash(data)}`,
      title = text(t.title),
      about = text(t.text),
      alt = text(
        t.kind
          ? `${t.big}, ${t.card ? 'a card with' : 'an outfit for'} Pepper the black cat`
          : `Pepper the black cat. ${t.big}`,
      ),
      meta = (k, v, name = 'property') => `<meta ${name}="${k}" content="${v}">`;
    add(`s/${id}.jpg`, data);
    shared.push(id);
    add(
      `s/${id}.html`,
      [
        '<!doctype html>',
        '<html lang="en"><head><meta charset="utf-8">',
        `<script async src="${go}" data-id="${id}"></script>`,
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
        `<title>${title} · PepperDoku</title>`,
        meta('description', about, 'name'),
        meta('theme-color', DAY[t.ink], 'name'),
        meta('og:type', 'website'),
        meta('og:site_name', 'PepperDoku'),
        meta('og:title', title),
        meta('og:description', about),
        meta('og:url', `${base}s/${id}`),
        meta('og:image', base + at),
        meta('og:image:type', 'image/jpeg'),
        meta('og:image:width', 1200),
        meta('og:image:height', 630),
        meta('og:image:alt', alt),
        meta('twitter:card', 'summary_large_image', 'name'),
        meta('twitter:title', title, 'name'),
        meta('twitter:description', about, 'name'),
        meta('twitter:image', base + at, 'name'),
        meta('twitter:image:alt', alt, 'name'),
        `<link rel="icon" type="image/png" sizes="48x48" href="/${icons['favicon-48.png']}">`,
        `<link rel="apple-touch-icon" href="/${icons['apple-touch-180.png']}">`,
        `<style>${look}</style></head>`,
        `<body style="--ink:${DAY[t.ink]}"><main><img src="/${at}" width="1200" height="630" alt="${alt}"><h1>${title}</h1><p>${about}</p><a href="/${['play', 'friend'].includes(id) ? '' : `#see=${id}`}">${t.kind ? 'See it in the game' : 'Play'}</a></main></body></html>`,
        '',
      ].join('\n'),
    );
  }
  pages.push(`<style>${look}</style>`); // its hash goes into the policy, like those of the other pages
}

/* ---------- what the offline worker keeps ----------
   core: the whole game without its pictures. Downloaded at the first visit, and complete before a new version takes over.
   soon: what the next minutes need and no more, about 2.4 MB: the other posters, the poster after a board, the small packs of the grid, and the first three packs
   in the shop, fetched one by one while the player is between boards.
   Everything else is kept when it is first seen, or when the game asks for it (see boot.js), like the player's own cards. The grid of outfits is one of those: the wardrobe fetches the outfits
   somebody has in color and the others as shapes, and in here all of them came in color, which hardly anybody saw. */
const ids = new Map(
  [...files]
    .filter(([p]) => p.startsWith('a/'))
    .map(([p, d]) => [p, createHash('sha256').update(d).digest('base64url').slice(0, 10)]),
);
const wanted = [...html.matchAll(/<link\b[^>]*as="image"[^>]*>/g)]
  .map(m => /href="([^"]+)"/.exec(m[0])?.[1])
  .filter(Boolean); // what the first screen shows first
const dirOf = n => dirs[n] || [],
  source = p => p.replace(/^a\/([\w-]+?)-[0-9a-f]{10}\//, '$1/');
const CORE = p =>
  (/\.(js|json|woff2)$/.test(p) && !dirOf('levels').includes(p)) ||
  p === 'manifest.webmanifest' ||
  frames.some(f => p === f.dir + 'index.html') ||
  wanted.includes(p) ||
  /^(art\/board\.webp|fit\/(none|none2|bow|bow-h|none-h)\.webp|b\/b-(sit|sit2|curl|run|run2)\.webp)$/.test(source(p)) ||
  p === icons['favicon-48.png'] ||
  p === icons['icon-192.png'];
const SOON = p =>
  /^b\/b-(party|yarn|box|wave)\.webp$|^fit\/(wsnow|astronaut|frostqueen|pirate|bee)\.webp$|^t\/(northern|globe)\.webp$|^open\/a\/(tune\.mp3|s\w+\.webp)$/.test(
    source(p),
  );
const core = [...files.keys()].filter(p => CORE(p)),
  soon = [...ids.keys()].filter(p => !core.includes(p) && SOON(p));
const sales = (rules.PACKS || [])
  .map((p, i) => [
    p.season || null,
    [`w${rules.LOOKS?.[i]?.file}`, `back${i}`]
      .map(n => dirOf('open').find(q => q.endsWith(`/a/${n}.webp`)))
      .filter(Boolean),
  ])
  .filter(([, l]) => l.length);
if (!APP) {
  const other = {};
  for (const [p, id] of ids)
    if (!core.includes(p) && !Object.values(icons).includes(p)) (other[dirname(p) + '/'] ??= {})[basename(p)] = id; // the installer reads the big icons itself
  const fill = {
    VERSION: version,
    CORE: JSON.stringify(core),
    OTHER: JSON.stringify(other),
    SOON: JSON.stringify(soon),
    SALES: JSON.stringify(sales),
    GO: JSON.stringify(forward),
  };
  add(
    'sw.js',
    (
      await esbuild.transform(
        swSource.replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k] ?? fail('sw.js wants ' + k)),
        { minify: true, target: 'es2022' },
      )
    ).code,
  );
}

/* ---------- checks, then write ---------- */
const real = new Set(
  existsSync(join(SRC, 'photos'))
    ? readdirSync(join(SRC, 'photos'))
        .filter(n => parseInt(n) <= 11)
        .map(n => hash(readFileSync(join(SRC, 'photos', n))))
    : [],
);
for (const [p, data] of files) if (real.has(hash(data))) fail(`${p} is one of the real photos`);
for (const [p, data] of files)
  if (/\.(js|html|webmanifest)$/.test(p) && !frames.some(f => p.startsWith(f.dir))) {
    const t = data.toString();
    for (const [, ref] of t.matchAll(/["'`(=](a\/[\w./-]+\.\w{2,})(?=["'`)])/g))
      if (!files.has(ref)) fail(`${p} points at ${ref}, which is not in the build`); // two letters at least: a/u.n is a division
    if (p === 'sw.js') continue;
    for (const n of Object.keys(js))
      if (new RegExp(`["'\`](\\./)?${esc(n)}["'\`]`).test(t)) fail(`${p} still points at the unhashed ${n}`);
    for (const [n] of swaps)
      if (n.endsWith('/')) {
        // "l" + '/', or a folder picked in a ${...}: the build can't see those
        const lost = new RegExp(
          `["'\`]${esc(n.slice(0, -1))}(?:/a)?["'\`]\\s*\\}/|["'\`]${esc(n.slice(0, -1))}["'\`]\\s*\\+\\s*["'\`]/`,
        ).exec(t);
        if (lost)
          fail(
            `${p} puts the folder ${n} together in pieces (${lost[0]}). Write it as \`${n}\${...}\`, so it gets its real name`,
          );
      }
    if (/https?:\/\/fonts\./.test(t)) fail(`${p} still uses Google's font servers`);
  }
const release = ['engine.js', 'game.js', ...Object.keys(js)]
    .map(n => /VERSION\s*=\s*'(\d+\.\d+\.\d+)'/.exec(js[n] || '')?.[1])
    .find(Boolean),
  newest = /^## ([\d.]+)/m.exec(readFileSync(join(ROOT, '../CHANGELOG.md'), 'utf8'))?.[1];
if (release !== newest) {
  const m = `The game says ${release}, CHANGELOG.md says ${newest}`;
  if (process.env.GAME) console.warn('! ' + m);
  else fail(m);
}
if (/<[^>]+\son[a-z]+\s*=\s*"/i.test(html))
  console.warn('! index.html has inline event handlers, which the CSP blocks');
if (frames.length > 1) fail('vercel.base.json has room for one page in a frame');
const frame = frames[0],
  none = 'a/none-0/';
// A folder's name changes with anything in it, but a game that was open before the release still asks for the old name. Vercel looks
// for a file first and only then at these: an old address of a picture, film or sound gives today's. Never code or levels: those must match their version.
const olds = Object.entries(dirs)
  .filter(([n]) => n !== 'levels')
  .flatMap(([n, l]) => {
    const p = l.find(p => MEDIA.test(p));
    if (!p) return [];
    const now = /^a\/[\w-]+-[0-9a-f]{10}\//.exec(p)[0];
    return [`,\n    { "source": "/a/${n}-([0-9a-f]{10})/(.*\\\\.(?:${KINDS}))", "destination": "/${now}$2" }`];
  })
  .join('');
const vercel = readFileSync(join(OWN, 'vercel.base.json'), 'utf8')
  .replace('{{OLD_PICTURES}}', () => olds)
  .replace('{{SHARED}}', () => shared.join('|') || 'play')
  .replaceAll('{{FRAME}}', () => frame?.dir ?? none)
  .replace('{{FRAME_SRC}}', () => (frame ? "'self'" : "'none'"))
  .replace('{{FRAME_STYLE_HASHES}}', () => sums(STYLE, frame?.page ?? ''))
  .replace('{{FRAME_SCRIPT_HASHES}}', () => sums(INLINE, frame?.page ?? ''))
  .replace('{{STYLE_HASHES}}', () => sums(STYLE, html, ...pages))
  .replace('{{SCRIPT_HASHES}}', () => sums(INLINE, html));
JSON.parse(vercel);
rmSync(TMP, { recursive: true, force: true });
for (const [p, data] of files) {
  mkdirSync(dirname(join(TMP, p)), { recursive: true });
  writeFileSync(join(TMP, p), data);
}
rmSync(OUT, { recursive: true, force: true });
renameSync(TMP, OUT);
if (!APP) writeFileSync(process.env.OUT ? `${OUT}.vercel.json` : join(ROOT, 'vercel.json'), vercel);

// The server checks finished levels against the answers alone, so it carries those and not the boards.
const answers = {
  name: 'answers',
  setup(b) {
    b.onResolve({ filter: /^answers$/ }, () => ({ path: 'answers', namespace: 'answers' }));
    b.onLoad({ filter: /.*/, namespace: 'answers' }, () => {
      const read = f => JSON.parse(readFileSync(join(SRC, f), 'utf8')),
        a = read('levels.json').journey.map(l => String(l.s));
      for (let k = 0; existsSync(join(SRC, `levels/${k}.json`)); k++)
        for (const v of read(`levels/${k}.json`)) {
          const n = Math.floor(Math.sqrt(v.length));
          a.push(v.slice(n * n));
        }
      return { loader: 'js', contents: `export default ${JSON.stringify(a.join(' '))}.split(' ')` };
    });
  },
};
if (!process.env.OUT)
  await esbuild.build({
    entryPoints: [join(ROOT, 'server/entry.js')],
    bundle: true,
    plugins: [answers],
    platform: 'node',
    external: ['next/headers'],
    format: 'esm',
    target: 'node22',
    minify: true,
    outfile: join(ROOT, 'fn/server.mjs'),
    logLevel: 'warning',
    banner: { js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);" },
  });

const kb = l => {
  const n = l.reduce((s, p) => s + files.get(p).length, 0) / 1024;
  return n < 10240 ? n.toFixed(0) + ' KB' : (n / 1024).toFixed(1) + ' MB';
};
console.log(`PepperDoku ${APP ? release + ' for the app' : version}: ${files.size} files, ${kb([...files.keys()])}`);
console.log(
  `  page ${kb(['index.html'])}, scripts at the start ${kb([...preload])} of ${kb(chunks)}, offline set ${kb(core)}, soon after ${kb([...soon, ...sales.slice(0, 3).flatMap(s => s[1])])}`,
);
if (shared.length)
  console.log(
    `  shared links: ${shared.length} pages, with pictures ${kb([...files.keys()].filter(p => p.startsWith('s/')))}`,
  );
console.log(
  '  folders ' +
    Object.entries(dirs)
      .map(([n, l]) => `${n} ${kb(l)}`)
      .join(', '),
);
if (!SITE && !APP)
  console.log(
    '  SITE_URL is not set: the game’s own preview has no picture, and those of shared links no full address.',
  );
if (placeholders.length && !APP)
  console.log(
    `  Plain orange placeholder in use for: ${placeholders.join(', ')} (add src/icon-1024.png, src/og.png and build again)`,
  );
