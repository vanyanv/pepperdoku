// Reads the game's folder. Pictures and data files go into the build right away, under names with a hash, and point() puts those names into the
// page, the styles and the scripts.
//
//   *.js, *.css in any folder      kept as text for the other steps
//   a folder with an index.html    a page shown in a frame, with everything in it: see framed-page.js
//   a folder without code or folders in it   goes along as it is, under a name with a hash, so the game may put the names of its files together at run time
//   any other file, and every font           gets a hash in its own name
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, posix, sep } from 'node:path';
import { NOT_GAME, PUBLIC } from './names.js';
import { add, addHashed, escapeRegex, fail, hash, withoutPlace } from './output.js';
import { GAME } from './settings.js';

/** Scripts and style sheets: path in the game -> text */
export const scripts = {},
  styles = {};
/** Folders that went along as they are: public name -> paths in dist */
export const folders = {};
/** Pages in frames: { name, inside, data } */
export const framed = [];
/** [name in the game, name in dist, the pattern that finds it] */
const renamed = [];
let page = '';

/** Adds a folder (its name ends with a slash) and returns what its name in the game turns into. */
export function addFolder(name, names, data) {
  const [publicName, start = ''] = (PUBLIC[name] ?? basename(name) + '/').split('/'),
    inside = names.map(n => start + n),
    to = `a/${publicName}-${hash(...inside, ...data)}/`;
  if (folders[publicName])
    fail(`Two folders would be called ${publicName}. Give ${name} a name in PUBLIC, in names.js`);
  folders[publicName] = inside.map((n, i) => add(to + n, data[i]));
  return to + start;
}

/** From now on point() turns the first name into the second. */
export function rename(name, to) {
  const start = `(["'\`(=])(?:\\./)?`;
  let rest = escapeRegex(name);
  if (name === 'b-') rest = `b-(?=(?:[\\w-]+|\\$\\{[^\`"']+?\\})\\.webp)`;
  else if (!name.endsWith('/')) rest += '(?=["\'`)?#])';
  renamed.push([name, to, new RegExp(start + rest, 'g')]);
}

const sorted = names => names.sort((a, b) => (a < b ? -1 : 1));

/** folder: '' for the game's own, or a name with its slash. */
function gather(folder) {
  const all = readdirSync(join(GAME, folder), { withFileTypes: true }).filter(f => !NOT_GAME.test(f.name)),
    below = sorted(all.filter(f => f.isDirectory()).map(f => f.name)),
    read = n => withoutPlace(folder + n, readFileSync(join(GAME, folder, n)));
  let names = sorted(all.filter(f => f.isFile()).map(f => f.name));

  if (folder && names.includes('index.html')) {
    const inside = readdirSync(join(GAME, folder), { recursive: true })
      .map(n => String(n).split(sep).join('/'))
      .filter(n => !n.split('/').some(x => NOT_GAME.test(x)) && statSync(join(GAME, folder, n)).isFile())
      .sort();
    framed.push({ name: folder, inside, data: inside.map(read) });
    return;
  }
  if (folder && !below.length && !names.some(n => /\.(js|css|woff2)$/.test(n))) {
    // the album is asked for as photos/ until it has moved to art/album/
    if (names.length) rename(folder === 'album/' ? 'photos/' : folder, addFolder(folder, names, names.map(read)));
    return;
  }
  if (!folder) {
    // until the poses have moved to art/poses/
    const poses = names.filter(n => /^b-[\w-]+\.webp$/.test(n));
    if (poses.length) rename('b-', addFolder('b/', poses, poses.map(read)) + 'b-');
    names = names.filter(n => !poses.includes(n));
  }
  for (const n of names) {
    const path = folder + n;
    if (path === 'index.html') page = read(n).toString();
    else if (n.endsWith('.js')) scripts[path] = read(n).toString();
    else if (n.endsWith('.css')) styles[path] = read(n).toString();
    else rename(path, addHashed(n, read(n)));
  }
  for (const n of below) gather(`${folder}${n}/`);
}

/** Reads everything, and returns the game's index.html. */
export function readGame() {
  gather('');
  return page || fail('No index.html in ' + GAME);
}

/** Path in the game of a file the build itself needs, wherever it is now. undefined: there is none. */
export function whereIs(name) {
  const found = [...Object.keys(scripts), ...renamed.map(([n]) => n)].filter(path => basename(path) === name);
  if (found.length > 1) fail(`Which one is ${name}: ${found.join(' or ')}?`);
  return found[0];
}

/** The names of files and folders in the game that have another one in dist */
export const renamedNames = () => renamed.map(([name]) => name);
/** The same for one name: its path in dist */
export const publicPath = name => renamed.find(([n]) => n === name)?.[1];

/** Puts the real names into HTML or CSS. */
export const point = text => renamed.reduce((t, [, to, pattern]) => t.replace(pattern, (_, quote) => quote + to), text);
/** The same for a script, where (t/3) is a sum and no address. */
export const pointScript = text =>
  renamed.reduce(
    (t, [, to, pattern]) =>
      t.replace(pattern, (found, quote, at) =>
        /["'`]/.test(quote) || t.slice(at - 3, at + 1) === 'url(' ? quote + to : found,
      ),
    text,
  );
/** And for a page in a frame, whose addresses lead out of its folder with ../ . In dist all of them are in a/, beside the folder. */
export const pointFramed = (folder, text) =>
  text.replace(/(["'`(=])((?:\.\.\/)+[\w./-]*)/g, (found, quote, address) => {
    const path = posix.join(folder, address),
      hit = renamed.find(([name]) => (/[/-]$/.test(name) ? path.startsWith(name) : path === name));
    if (hit) return `${quote}../${hit[1].slice(2)}${path.slice(hit[0].length)}`;
    // '../../../' alone is the game itself. What art.js says may already be joined to it, and has its real name by now
    const isDeep = folder.split('/').length > 2;
    if (isDeep && path === './') return `${quote}../../`;
    if (isDeep && path.startsWith('a/')) return `${quote}../../${path}`;
    return found;
  });
