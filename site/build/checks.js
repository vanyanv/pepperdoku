// What has to be true before anything is written. Each of these has gone wrong once, or would go wrong without a word.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkLayers } from '../../tools/check-layers.mjs';
import { renamedNames, scripts } from './game.js';
import { escapeRegex, fail, files, hash } from './output.js';
import { GAME, IS_COPY, ROOT } from './settings.js';

/** The real photos of Pepper are private. */
function noRealPhotos() {
  const folder = join(GAME, 'photos');
  if (!existsSync(folder)) return;
  const real = new Set(
    readdirSync(folder)
      .filter(name => parseInt(name) <= 11)
      .map(name => hash(readFileSync(join(folder, name)))),
  );
  for (const [path, data] of files) if (real.has(hash(data))) fail(`${path} is one of the real photos`);
}

/** The build can't see "l" + '/', or a folder picked in a ${...}, and then the game would ask for a name that is not there. */
function foldersAreWhole(path, text) {
  for (const name of renamedNames().filter(n => n.endsWith('/'))) {
    const folder = escapeRegex(name.slice(0, -1)),
      pieces = new RegExp(`["'\`]${folder}(?:/a)?["'\`]\\s*\\}/|["'\`]${folder}["'\`]\\s*\\+\\s*["'\`]/`).exec(text);
    if (pieces)
      fail(
        `${path} puts the folder ${name} together in pieces (${pieces[0]}). Write it as \`${name}\${...}\`, so it gets its real name`,
      );
    // art/ or screens/: whatever still starts with that was not given its real name
    const top = name.slice(0, name.indexOf('/') + 1),
      left = top !== name && new RegExp(`["'\`(=](?:\\./)?${escapeRegex(top)}[\\w./$-]*`).exec(text);
    if (left) fail(`${path} still has the address ${left[0].slice(1)}, which is no folder of the game`);
  }
}

/** Every address in the page and its scripts leads to a file of this build. framedPage: has addresses of its own kind */
function addressesLead(framedPage) {
  for (const [path, data] of files) {
    if (!/\.(js|html|webmanifest)$/.test(path) || (framedPage && path.startsWith(framedPage.folder))) continue;
    const text = data.toString();
    // two letters at least for the ending: a/u.n is a division
    for (const [, address] of text.matchAll(/["'`(=](a\/[\w./-]+\.\w{2,})(?=["'`)])/g))
      if (!files.has(address)) fail(`${path} points at ${address}, which is not in the build`);
    for (const [, , worker] of text.matchAll(/new Worker\(\s*(["'`])([^"'`]+)\1/g))
      if (!files.has(worker)) fail(`${path} starts the worker ${worker}, which was not built`);
    if (path === 'sw.js') continue;
    for (const name of Object.keys(scripts))
      if (new RegExp(`["'\`](\\./)?${escapeRegex(name)}["'\`]`).test(text))
        fail(`${path} still points at the unhashed ${name}`);
    foldersAreWhole(path, text);
    if (/https?:\/\/fonts\./.test(text)) fail(`${path} still uses Google's font servers`);
  }
}

/** The changelog has an entry for this version. */
function versionIsNoted(version) {
  const newest = /^## ([\d.]+)/m.exec(readFileSync(join(ROOT, '../CHANGELOG.md'), 'utf8'))?.[1];
  if (version === newest) return;
  const message = `The game says ${version}, CHANGELOG.md says ${newest}`;
  if (!IS_COPY) fail(message);
  console.warn('! ' + message);
}

/** What loads before the first screen decides how fast the game opens on a slow phone. What not every player needs at once belongs behind an import(). */
const MOST_AT_START = 210; // KB, as sent before it is packed
function startIsSmall(first) {
  const size = [...first].reduce((sum, path) => sum + files.get(path).length, 0) / 1024;
  if (size <= MOST_AT_START) return;
  const message = `The scripts at the start are ${size.toFixed(0)} KB, and ${MOST_AT_START} is the most`;
  if (!IS_COPY) fail(message);
  console.warn('! ' + message);
}

/** version: the game's, from config.js. first: the scripts of the start */
export function checkAll({ framedPage, version, first }) {
  startIsSmall(first);
  noRealPhotos();
  addressesLead(framedPage);
  versionIsNoted(version);
  const { problems } = checkLayers(GAME);
  if (!problems.length) return;
  const message = `${problems.length} things are not where the layers want them, like ${problems[0]}. All of them: npm run check:layers`;
  if (!IS_COPY) fail(message);
  console.warn('! ' + message);
}
