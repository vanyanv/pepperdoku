// Does every file of the game import only what it may? The layers keep the code in one direction: a file may use its own folder and the layers before
// it in LAYERS, never one after it. Usage: npm run check:layers   (or node tools/check-layers.mjs [game folder]). The website's build runs it, too, and stops.
//
// It also looks for rings of imports, files of the same name, names that are not in kebab-case, files that lie in no layer's folder, and files that
// grew too long to read in one go.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** From the bottom up. A name with .js is a single file in game/, the others are folders. */
export const LAYERS = [
  'config.js', // version, storage names, addresses
  'art.js', // where the pictures are
  'lib', // small helpers that know nothing of the game
  'data', // lists
  'rules', // pure rules, which the server uses, too
  'platform', // phone and browser
  'sound',
  'graphics', // WebGL and canvas
  'state', // the saved game, the account
  'ui', // the kit every screen is made of
  'motion', // springs
  'parts', // pieces of the game that two or more screens use
  'board', // the puzzle
  'screens', // one folder for each area; an area never imports another one
  'start', // start-up and wiring, which knows everything
  'main.js',
];
/** These may reach every screen. */
const KNOWS_ALL = /^(main\.js|start\/|screens\/[\w-]+\.js$)/;
/** How many lines a file may have. One that needs more does two things: cut it in two. Lists and the code for the graphics chip may be longer. */
const MOST_LINES = { js: 420, css: 520 },
  MAY_BE_LONGER = /^data\/|-shader\.js$/;
/** What site/ may import from the game: it has no page. */
const FOR_SERVER = ['config.js', 'art.js', 'lib', 'data', 'rules'];

const top = path => path.split('/')[0];
const layerOf = path => LAYERS.indexOf(top(path));
/** screens/packs/pack-shop.js -> packs, screens/routes.js -> '' */
const areaOf = path => (/^screens\/([^/]+)\//.exec(path) || [])[1] || '';

/** Every file below a folder, as paths with / */
const listFiles = (folder, wanted) =>
  readdirSync(folder, { recursive: true })
    .map(name => String(name).split(sep).join('/'))
    .filter(name => wanted.test(name) && !/(^|\/)(node_modules|photos|dist|fn)\//.test(name))
    .sort();

/** [{ path, isLazy }]: what a script imports from files. A line of a comment is no import. */
export function importsOf(code) {
  const text = code.replace(/^\s*(\/\/|\/?\*).*$/gm, ''),
    found = [];
  for (const [, path] of text.matchAll(/\b(?:import|export)\b[^'"`;()]*?\bfrom\s*['"](\.[^'"]+)['"]/g))
    found.push({ path, isLazy: false });
  for (const [, path] of text.matchAll(/^\s*import\s*['"](\.[^'"]+)['"]/gm)) found.push({ path, isLazy: false });
  for (const [, path] of text.matchAll(/\bimport\(\s*['"`](\.[^'"`]+)['"`]\s*\)/g)) found.push({ path, isLazy: true });
  return found;
}

/** Why `from` may not import `to`, or '' */
function objection(from, to) {
  if (KNOWS_ALL.test(from)) return '';
  const [a, b] = [layerOf(from), layerOf(to)];
  if (a < 0 || b < 0) return ''; // not in a layer's folder yet: that is a problem of its own
  if (b > a) return `${top(to)} comes after ${top(from)}`;
  if (top(from) === 'screens' && top(to) === 'screens' && areaOf(from) !== areaOf(to))
    return areaOf(to)
      ? `one area of screens may not know another: what both need belongs in parts/`
      : `only main.js and start/ may know ${basename(to)}`;
  return '';
}

/** Rings of imports, each as a list of paths. Lazy imports are none: the file is there by then. */
function rings(imports) {
  const done = new Set(),
    way = [],
    found = [];
  const visit = path => {
    const at = way.indexOf(path);
    if (at >= 0) return found.push([...way.slice(at), path]);
    if (done.has(path)) return undefined;
    way.push(path);
    for (const next of imports.get(path) || []) visit(next);
    way.pop();
    done.add(path);
    return undefined;
  };
  for (const path of imports.keys()) visit(path);
  return found;
}

/** Returns { problems, scripts }: sentences, and how many scripts there are. site: the website's folder, if its imports are to be checked, too */
export function checkLayers(game, site) {
  const scripts = listFiles(game, /\.js$/),
    problems = [],
    imports = new Map();
  for (const from of scripts) {
    const now = [];
    for (const { path, isLazy } of importsOf(readFileSync(join(game, from), 'utf8'))) {
      const to = posix.join(dirname(from), path);
      if (!existsSync(join(game, to))) {
        problems.push(`${from} imports ${path}, which is not there`);
        continue;
      }
      if (!isLazy) now.push(to);
      const why = objection(from, to);
      if (why) problems.push(`${from} imports ${to}: ${why}`);
    }
    imports.set(from, now);
  }
  for (const ring of rings(imports)) problems.push(`A ring of imports: ${ring.join(' > ')}`);

  for (const path of listFiles(game, /\.(js|css)$/)) {
    const lines = readFileSync(join(game, path), 'utf8').split('\n').length - 1,
      most = MOST_LINES[path.split('.').pop()];
    if (lines > most && !MAY_BE_LONGER.test(path)) problems.push(`${path} has ${lines} lines, and ${most} is the most`);
  }

  // Older copies of the game, which a build may be given, have all their files in one folder: there is nothing to say about places and names.
  const isSorted = scripts.some(path => areaOf(path) && !path.includes('/opening/'));
  if (isSorted) {
    for (const path of scripts) if (layerOf(path) < 0) problems.push(`${path} is in no layer's folder`);
    const places = new Map();
    for (const path of scripts) places.set(basename(path), [...(places.get(basename(path)) || []), path]);
    for (const [name, paths] of places) {
      if (paths.length > 1) problems.push(`Several files are called ${name}: ${paths.join(', ')}`);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*\.js$/.test(name)) problems.push(`${paths[0]}: names are in kebab-case`);
      if (name === 'index.js') problems.push(`${paths[0]}: call it what it is, not index.js`);
    }
  }
  if (site && isSorted)
    for (const from of listFiles(site, /\.(js|mjs)$/).filter(path => !/\.test\.mjs$/.test(path)))
      for (const { path } of importsOf(readFileSync(join(site, from), 'utf8'))) {
        const to = posix.join('site', dirname(from), path);
        if (to.startsWith('game/') && !FOR_SERVER.includes(top(to.slice(5))))
          problems.push(`site/${from} imports ${to}: without a page only ${FOR_SERVER.join(', ')} work`);
      }
  return { problems, scripts: scripts.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = path => fileURLToPath(new URL(path, import.meta.url)),
    { problems, scripts } = checkLayers(process.argv[2] || at('../game'), at('../site'));
  for (const problem of problems) console.log('  ' + problem);
  console.log(
    problems.length ? `${problems.length} problems` : `${scripts} scripts, and every import goes the right way`,
  );
  process.exitCode = problems.length ? 1 : 0;
}
