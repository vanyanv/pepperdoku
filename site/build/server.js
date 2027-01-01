// Bundles the server into fn/server.mjs, which api/*.js serve.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as esbuild from 'esbuild';
import { whereIs } from './game.js';
import { FIRST_LEVELS } from './names.js';
import { GAME, ROOT } from './settings.js';

/** Every level's answer, in order. The server checks finished levels against the answers alone, so it carries those and not the boards. */
function levelAnswers() {
  const first = join(GAME, whereIs(FIRST_LEVELS)),
    later = k => join(dirname(first), `levels/${k}.json`),
    read = path => JSON.parse(readFileSync(path, 'utf8')),
    answers = read(first).journey.map(level => String(level.s));
  for (let k = 0; existsSync(later(k)); k++)
    for (const level of read(later(k))) {
      // a later level is one text: size x size letters for the colors, then the answer
      const size = Math.floor(Math.sqrt(level.length));
      answers.push(level.slice(size * size));
    }
  return answers;
}
const answersPlugin = {
  name: 'answers',
  setup(build) {
    build.onResolve({ filter: /^answers$/ }, () => ({ path: 'answers', namespace: 'answers' }));
    build.onLoad({ filter: /.*/, namespace: 'answers' }, () => ({
      loader: 'js',
      contents: `export default ${JSON.stringify(levelAnswers().join(' '))}.split(' ')`,
    }));
  },
};
export const buildServer = () =>
  esbuild.build({
    entryPoints: [join(ROOT, 'server/entry.js')],
    bundle: true,
    plugins: [answersPlugin],
    platform: 'node',
    external: ['next/headers'],
    format: 'esm',
    target: 'node22',
    minify: true,
    outfile: join(ROOT, 'fn/server.mjs'),
    logLevel: 'warning',
    banner: { js: "import{createRequire}from'node:module';const require=createRequire(import.meta.url);" },
  });
