// Builds ../game into dist/, and refreshes vercel.json and the server's bundle. Usage: node build.mjs
//   SITE_URL=https://example.com   absolute address for share previews. Without it the ones under /s/ start with a slash, and chat apps show no picture
//   OUT=dir                        build somewhere else, leaving dist/, fn/ and vercel.json alone
//   GAME=dir                       build that folder instead of ../game
//   RELEASE=text                   forces a new version id even if nothing changed
//   SUPPORT_EMAIL=help@example.com the address on the privacy and support pages, which are left out without it
//   DUEL=0                         leaves 1v1 out
//   APP=1 OUT=dir API_URL=https://example.com   the files for the iPhone app instead: no installer, no offline worker, no bot check, and a policy in the pages
//
// This file is the order of the steps; each step is a module in build/. What the build expects of the game:
//   index.html    links its style sheets, which are put into the page in that order, and starts with one module script.
//   scripts       lie in any folder. What main.js imports loads at once, what it import()s becomes a file of its own. Those need different names.
//   addresses     An import counts from the script it is in, url() from its style sheet, and a worker is new Worker(new URL('./x.js', import.meta.url)).
//                 The address of a picture, sound or data file counts from index.html, in every script (from its own page for the framed one). It has to
//                 start with its whole folder in one piece, `art/cards/small/${id}.webp`, because in dist the folder has another name.
// Everything under dist/a/ has a hash of what is in it in its own name, or in its folder's. So it can be kept for ever. See build/names.js for folders' names.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { addFonts, addIcons, addMailPictures, addManifest } from './build/assets.js';
import { checkAll } from './build/checks.js';
import { buildFramedPage } from './build/framed-page.js';
import { readGame, whereIs } from './build/game.js';
import { hostingConfig } from './build/hosting.js';
import { addInfoPages } from './build/info-pages.js';
import { SHARED_MODULES } from './build/names.js';
import { addOfflineWorker, offlineLists, workerSource } from './build/offline.js';
import { add, fail, files, hash, write } from './build/output.js';
import { addBoot, addBotCheck, addSearchFiles, buildPage, headOf, startScripts } from './build/page.js';
import { warnOfHandlers, withPolicy } from './build/policy.js';
import { report } from './build/report.js';
import { buildScripts, buildWorkers } from './build/scripts.js';
import { buildServer } from './build/server.js';
import { GAME, IS_APP, IS_RELEASE, OUT, RELEASE, ROOT } from './build/settings.js';
import { addSharePages, shareScript } from './build/share-pages.js';

/** Loads modules of the game and returns everything they export. */
async function load(...names) {
  const all = {};
  for (const path of names.map(name => whereIs(name) ?? fail(`The build needs ${name}, and the game has no such file`)))
    Object.assign(
      all,
      await import(pathToFileURL(join(GAME, path)).href).catch(e =>
        fail(`${path} has to load without a page: ${e.message}`),
      ),
    );
  return all;
}

/* ---------- the game: pictures first, for everything else needs their names ---------- */
const html = readGame(),
  { VERSION } = await load('config.js'),
  rules = await load(...SHARED_MODULES),
  inWorkers = await buildWorkers(),
  framedPage = await buildFramedPage(),
  { entries, early } = startScripts(html),
  scripts = await buildScripts(entries, early, inWorkers);

/* ---------- what belongs to the website alone ---------- */
const letters = addFonts(),
  icons = addIcons();
if (!IS_APP) {
  addMailPictures();
  addManifest(icons);
}
const boot = IS_APP ? '' : await addBoot(),
  botCheck = IS_APP ? '' : await addBotCheck();

/* ---------- the page, and the version: it changes with everything a player gets ---------- */
let page = await buildPage(html, scripts);
const head = headOf(page, { letters, first: scripts.first, icons, botCheck });
if (!IS_APP) addSearchFiles();
const id = hash(
  page,
  head,
  IS_APP ? '' : workerSource(),
  boot,
  RELEASE,
  // in the order of their names: moving a file in the game is no new version
  ...[...files]
    .filter(([path]) => !path.startsWith('mail/'))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .flat(),
);
page = page.replace('<style>', () => `${head}\n<style>`);
if (IS_APP) page = withPolicy(page, 'index.html', { online: true });
else page = page.replace('</head>', () => `<script defer src="${boot}" data-v="${id}"></script>\n</head>`);
warnOfHandlers(page, 'index.html');
add('index.html', page);

/* ---------- pages that are no part of the version, and the offline worker ---------- */
const script = IS_APP ? '' : await shareScript(),
  infoPages = IS_APP ? [] : addInfoPages({ letters, icons }),
  { shared, pages: sharePages } = IS_APP ? { shared: [], pages: [] } : await addSharePages({ rules, script, icons }),
  offline = offlineLists({ page, framedPage, icons, rules });
if (!IS_APP) await addOfflineWorker({ ...offline, version: id, script, icons });

/* ---------- checks, then write ---------- */
checkAll({ framedPage, version: VERSION, first: scripts.first });
write(OUT);
if (!IS_APP)
  writeFileSync(
    IS_RELEASE ? join(ROOT, 'vercel.json') : `${OUT}.vercel.json`,
    hostingConfig({ page, pages: [...infoPages, ...sharePages], framedPage, shared }),
  );
if (IS_RELEASE) await buildServer();
report({ version: VERSION, id, scripts, offline, shared });
