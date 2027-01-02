// The game's page: its styles go into it, and its head gets what only a website or the app needs.
import { readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import * as esbuild from 'esbuild';
import { META } from '../../game/config.js';
import { LEVELS_WATCHED_FROM, SERVER_DEALS_FROM } from '../../game/rules/calendar.js';
import { point, styles } from './game.js';
import { add, addHashed, fail, withoutComments } from './output.js';
import { built, minified, minifiedStyle } from './scripts.js';
import { API_HOST, HAS_DUELS, IS_APP, OWN, SITE, SUPPORT_EMAIL } from './settings.js';

const own = name => readFileSync(join(OWN, name), 'utf8');
const ABOUT =
  'No ads. Real players only. Levels that never repeat. A free cat logic puzzle: find where Pepper, a fluffy black cat, is napping on every board, more than 15,000 of them.';

/** The scripts index.html starts, and those it names with <link rel="modulepreload"> because the first screen loads them by itself */
export const startScripts = html => {
  const entries = [...html.matchAll(/<script\b[^>]*\bsrc="(?:\.\/)?([\w./-]+\.js)"/g)].map(m => m[1]),
    early = [...html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="(?:\.\/)?([\w./-]+\.js)"/g)].map(m => m[1]);
  if (!entries.length) fail('index.html loads no script');
  return { entries, early };
};

/** boot.js, which registers the offline worker */
export const addBoot = async () => addHashed('boot.js', await minified(own('boot.js'), 'iife'));
/** The bot check, loaded with the sign-in sheet */
export async function addBotCheck() {
  const { outputFiles } = await esbuild.build({
    entryPoints: [join(OWN, 'human.js')],
    bundle: true,
    write: false,
    minify: true,
    format: 'esm',
    target: 'es2022',
    legalComments: 'none',
    logLevel: 'warning',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  return addHashed('human.js', outputFiles[0].contents);
}

/** url() counts from the style sheet, and inside the page from the page. Not for data:, https:, /, # and the %23 inside a drawn picture */
const fromPage = (sheet, css) =>
  css.replace(
    /url\(\s*(["']?)(?!["']|[a-z]+:|[/#%])([^"')]+)\1\s*\)/g,
    (_, quote, address) => `url(${quote}${posix.join(dirname(sheet), address)}${quote})`,
  );

/** Every style sheet goes into the page, in order: one request less before the first paint, and never a page without its look. */
async function withStyles(html) {
  const linked = new Set();
  let css = '';
  html = html.replace(
    /[ \t]*(?:<link\b(?=[^>]*rel="stylesheet")[^>]*href="(?:\.\/)?([^"]+)"[^>]*>|<style>([\s\S]*?)<\/style>)\n?/g,
    (_, sheet, inline) => {
      if (sheet) linked.add(sheet);
      if (sheet && styles[sheet] == null) fail(`index.html links ${sheet}, which is not in the game`);
      css += (sheet ? fromPage(sheet, styles[sheet]) : inline) + '\n';
      return '';
    },
  );
  if (!css.trim()) fail('index.html has no style');
  const unused = Object.keys(styles).filter(sheet => !linked.has(sheet));
  if (unused.length) console.warn(`! No page links ${unused.join(', ')}`);
  const code = await minifiedStyle(point(css));
  return html.replace('</head>', () => `<style>${code}</style>\n</head>`);
}

/** guard.js helps when other scripts don't come, so it is in the page itself. In the app they are always there. */
async function withGuard(html, first, later) {
  const code = await minified(
    own('guard.js')
      .replace("'{{FIRST}}'", () => JSON.stringify([...first]))
      .replace("'{{LATER}}'", () => JSON.stringify(later)),
    'iife',
  );
  return html.replace(/(<meta charset="utf-8"\s*\/?>)/i, (_, meta) => `${meta}\n<script>${code.trim()}</script>`);
}

/** The page with styles and real names, but without what headOf() adds. first, later: from buildScripts() */
export async function buildPage(html, { first, later }) {
  let page = withoutComments(html)
    .replace(/[ \t]*<link\b[^>]*rel="modulepreload"[^>]*>\n?/g, '')
    .replace(/[ \t]*<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="font")[^>]*>\n?/g, '')
    .replace(/[ \t]*<meta name="claude:[^>]*>\n?/g, '');
  page = await withStyles(page);
  if (!IS_APP) page = await withGuard(page, first, later);
  return point(page).replace(
    /(<script\b[^>]*\bsrc=")(?:\.\/)?([\w./-]+\.js)"/g,
    (_, start, script) => `${start}${built[script]}"`,
  );
}

const meta = (name, content) => `<meta name="${name}" content="${content}">`,
  property = (name, content) => `<meta property="${name}" content="${content}">`;

/** Share pictures need a full address, so without SITE_URL they are left out. */
const sharePicture = icons => [
  `<link rel="canonical" href="${SITE}">`,
  property('og:url', SITE),
  property('og:image', SITE + icons['og.jpg']),
  property('og:image:width', 1200),
  property('og:image:height', 630),
  property('og:image:alt', 'PepperDoku, a cat logic puzzle'),
  meta('twitter:image', SITE + icons['og.jpg']),
];
function websiteHead(page, { icons, botCheck }) {
  const title = /<title>(.*?)<\/title>/.exec(page)?.[1] || 'PepperDoku',
    described = /<meta name="description" content="([^"]*)"/.exec(page)?.[1],
    about = described || ABOUT;
  return [
    meta(META.botCheck, botCheck),
    SUPPORT_EMAIL.includes('@') && meta(META.infoPages, 1), // the privacy and support pages are there
    meta(META.server, 'api/board'), // switches the leaderboard on
    HAS_DUELS && meta(META.duels, 1), // 1v1. DUEL=0 leaves it out, here and on the server
    '<link rel="manifest" href="manifest.webmanifest">',
    `<link rel="icon" type="image/png" sizes="48x48" href="${icons['favicon-48.png']}">`,
    `<link rel="apple-touch-icon" href="${icons['apple-touch-180.png']}">`,
    meta('apple-mobile-web-app-title', 'PepperDoku'),
    meta('apple-mobile-web-app-capable', 'yes'),
    // from the Home Screen of an iPhone the game reaches up under the clock, so a film fills the screen
    meta('apple-mobile-web-app-status-bar-style', 'black-translucent'),
    !page.includes('name="description"') && meta('description', about),
    property('og:type', 'website'),
    property('og:site_name', 'PepperDoku'),
    property('og:title', title),
    property('og:description', about),
    meta('twitter:card', 'summary_large_image'),
    meta('twitter:title', title),
    meta('twitter:description', about),
    ...(SITE ? sharePicture(icons) : []),
  ];
}
/** What the build adds to the page's head. letters: where the font is. first: the scripts of the start */
export const headOf = (page, { letters, first, icons, botCheck }) =>
  [
    `<link rel="preload" href="${letters}" as="font" type="font/woff2" crossorigin>`,
    ...[...first].map(file => `<link rel="modulepreload" href="${file}">`),
    meta(META.serverDeals, SERVER_DEALS_FROM),
    meta(META.levelsWatched, LEVELS_WATCHED_FROM),
    ...(IS_APP
      ? [meta(META.server, API_HOST + '/api/board'), meta(META.app, 1)]
      : websiteHead(page, { icons, botCheck })),
  ]
    .filter(Boolean)
    .join('\n');

/** Search engines: the page may be found, the server's answers with players' names in them may not. */
export function addSearchFiles() {
  add('robots.txt', `User-agent: *\nDisallow: /api/\n${SITE ? `\nSitemap: ${SITE}sitemap.xml\n` : ''}`);
  if (SITE)
    add(
      'sitemap.xml',
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc></url>\n</urlset>\n`,
    );
}
