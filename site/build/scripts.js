// Puts the game's scripts together with esbuild. What main.js imports loads at once, what it import()s becomes a file of its own, and so does every worker.
import { readFileSync } from 'node:fs';
import { basename, dirname, join, posix, relative, sep } from 'node:path';
import * as esbuild from 'esbuild';
import { pointScript, scripts } from './game.js';
import { add, addHashed, fail } from './output.js';
import { LONG_LIST, shortened } from './rows.js';
import { GAME } from './settings.js';

/** Scripts that are a file of their own: path in the game -> path in dist */
export const built = {};

const inGame = path => relative(GAME, path).split(sep).join('/');

/* ---------- workers ----------
   new Worker(new URL('./gen.js', import.meta.url)) counts from the script it is in, new Worker('gen.js') from index.html.
   audio.js starts itself, new Worker(import.meta.url): such a script stays alone in its file, or its worker would be the whole game. */
const WORKER =
    /new Worker\(\s*(?:new URL\(\s*(["'`])([\w./-]+\.js)\1\s*,\s*import\.meta\.url\s*,?\s*\)|(["'`])([\w./-]+\.js)\3)/g,
  STARTS_ITSELF = /new Worker\(\s*import\.meta\.url/;
const workerPath = (script, [, , beside, , fromPage]) =>
  beside ? posix.join(dirname(script), beside) : posix.normalize(fromPage);
const withoutCommentLines = code => code.replace(/^\s*(\/\/|\/?\*).*$/gm, '');

/** { alone, workers }: the scripts that start themselves as a worker, and those that others start */
function findWorkers() {
  const alone = new Set(),
    workers = new Set();
  for (const [path, code] of Object.entries(scripts)) {
    if (STARTS_ITSELF.test(code)) alone.add(path);
    for (const found of code.matchAll(WORKER)) {
      const worker = workerPath(path, found);
      if (scripts[worker] == null) fail(`${path} starts the worker ${worker}, which is not in the game`);
      workers.add(worker);
    }
    const rest = withoutCommentLines(code.replace(WORKER, '').replace(STARTS_ITSELF, ''));
    if (/new Worker\(/.test(rest))
      fail(`${path} starts a worker the build can't see. Write new Worker(new URL('./name.js', import.meta.url), ...)`);
    if (/import\.meta/.test(rest))
      fail(`${path} uses import.meta. Scripts are put together, so it would be the address of another file`);
  }
  return { alone, workers };
}

/* ---------- esbuild ---------- */
let alone = new Set();
const plugin = {
  name: 'pepper',
  setup(build) {
    build.onResolve({ filter: /^\.\.?\/.+\.js$/ }, ({ path, kind, resolveDir }) => {
      const script = inGame(join(resolveDir, path));
      if (kind === 'entry-point' || !alone.has(script)) return undefined;
      return { path: './' + basename(built[script]), external: true };
    });
    build.onLoad({ filter: /\.js$/ }, async ({ path }) => {
      const script = inGame(path);
      // the own scripts of a page in a frame: framed-page.js sees to their addresses afterwards
      if (scripts[script] == null) return { loader: 'js', contents: readFileSync(path, 'utf8') };
      if (script === LONG_LIST) return { loader: 'js', contents: await shortened(scripts[script]) };
      const contents = pointScript(scripts[script]).replace(WORKER, (found, ...groups) => {
        const file = built[workerPath(script, [found, ...groups])];
        return file ? `new Worker('${file}'` : found;
      });
      return { loader: 'js', contents };
    });
  },
};
const OPTIONS = {
  absWorkingDir: GAME, // so esbuild calls the scripts what they are called here
  bundle: true,
  write: false,
  minify: true,
  format: 'esm',
  target: 'es2022',
  legalComments: 'none',
  charset: 'utf8', // ’ as it is, not as \u2019: scripts that are modules or workers are always read as UTF-8
  logLevel: 'warning',
  plugins: [plugin],
};
/** One script with everything it imports. Returns { code, imports } */
export async function bundle(path) {
  const { outputFiles, metafile } = await esbuild.build({
    ...OPTIONS,
    entryPoints: [join(GAME, path)],
    metafile: true,
  });
  return { code: outputFiles[0].text, imports: Object.keys(metafile.inputs) };
}
/** Makes one of the website's own small scripts smaller. format: 'iife' keeps its names to itself, 'esm' is for a module, and without one it stays as it is. */
export const minified = async (code, format, target = 'es2022') =>
  (await esbuild.transform(code, { minify: true, format, target, legalComments: 'none' })).code;
export const minifiedStyle = async css =>
  (await esbuild.transform(css, { loader: 'css', minify: true, logLevel: 'warning', sourcefile: 'style' })).code.trim();

/** Builds the workers. First of all, because the other scripts need to know what they are called. Returns what each has inside. */
export async function buildWorkers() {
  const found = findWorkers(),
    inside = {};
  alone = found.alone;
  for (const path of new Set([...found.alone, ...found.workers])) {
    const { code, imports } = await bundle(path);
    inside[path] = imports;
    built[path] = addHashed(path, code);
  }
  return inside;
}

/**
 * Builds the game's scripts.
 * entries: what index.html starts. early: what it wants loaded at once besides. inWorkers: from buildWorkers().
 * Returns { chunks, first, later }: all files, those of the start, and for each script that loads later the files it needs besides those.
 */
export async function buildScripts(entries, early, inWorkers) {
  const { outputFiles, metafile } = await esbuild.build({
    ...OPTIONS,
    entryPoints: entries.map(path => join(GAME, path)),
    splitting: true,
    metafile: true,
    outdir: join(GAME, 'a'),
    entryNames: '[name]-[hash]',
    chunkNames: '[name]-[hash]',
  });
  for (const file of outputFiles) add('a/' + basename(file.path), file.contents);
  const outputs = Object.fromEntries(Object.entries(metafile.outputs).map(([p, o]) => ['a/' + basename(p), o])),
    used = new Set(Object.keys(metafile.inputs));
  for (const [file, { entryPoint }] of Object.entries(outputs)) if (entryPoint) built[entryPoint] = file;
  checkAlone(used, inWorkers);

  /** the files a file imports, itself included, but for those in `but` */
  const needs = (file, but, found = new Set()) => {
    if (but.has(file) || found.has(file)) return found;
    found.add(file);
    for (const { path, kind } of outputs[file]?.imports || [])
      if (kind === 'import-statement') needs('a/' + basename(path), but, found);
    return found;
  };
  const first = new Set();
  for (const path of [...entries, ...early]) {
    const file = built[path] ?? fail(`index.html wants ${path} early, but it is not a file of its own`);
    for (const needed of needs(file, first)) first.add(needed);
  }
  const later = {};
  for (const [file, { entryPoint }] of Object.entries(outputs)) {
    if (!entryPoint || first.has(file)) continue;
    const name = basename(entryPoint, '.js'); // what the game calls it when it asks guard.js for it
    if (later[name]) fail(`Two scripts that load later are called ${name}, and guard.js knows them by that name`);
    later[name] = [...needs(file, first)];
  }

  const anywhere = new Set([...used, ...Object.values(inWorkers).flat()]),
    unused = Object.keys(scripts).filter(path => !anywhere.has(path));
  if (unused.length) console.log(`  not used by the page, so not in it: ${unused.join(', ')}`);
  return { chunks: Object.keys(outputs), first, later };
}

/** A script that starts itself may only import what nobody else does, or that would be in the game twice, each with a state of its own. */
function checkAlone(used, inWorkers) {
  for (const path of alone) {
    const twice = inWorkers[path].filter(x => x !== path && used.has(x));
    if (used.has(path) || twice.length)
      fail(
        `${path} starts itself as a worker, so ${twice.join(', ') || 'it'} would be in the game twice. It may only import what nobody else does.`,
      );
  }
}
