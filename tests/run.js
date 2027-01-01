// Runs every test that needs no browser, side by side, and prints one line for each file.
// npm run test:node                  all of them
// npm run test:node -- packs server  only the files with one of these words in their path
// It fails when a check fails, when a file crashes or hangs, and when a file made fewer checks than it should: a test that stops half-way must not look fine.
// JOBS=2   how many at the same time (as many as the computer has cores, unless given)
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

/** Every file and how many checks it makes. New checks? Raise the number. The slowest files come first, so nothing waits for them at the end. */
const CHECKS = {
  'tests/people.mjs': 200,
  'tests/why.mjs': 22,
  'tests/levels.mjs': 8,
  'site/server/server.test.mjs': 599,
  'tests/golden-packs.mjs': 4,
  'site/server/lists.test.mjs': 33,
  'site/server/races.test.mjs': 108,
  'site/server/hardcore.test.mjs': 57,
  'tests/packs.mjs': 100,
  'tests/board-logic.mjs': 5,
  'tests/engine.mjs': 204,
  'site/server/together.test.mjs': 12,
  'tests/golden-boards.mjs': 42,
  'tests/cards.mjs': 31,
  'tests/purse.mjs': 37,
  'tests/keep.mjs': 6,
  'tests/piece-data.mjs': 12,
  'tests/pace.mjs': 10,
};
/** Files in the same folders that are no tests: helpers, and servers for the browser tests. */
const NO_TESTS = ['tests/api.mjs', 'tests/stand.mjs', 'tests/packs-list.mjs'];
/** A file that takes longer than this hangs. */
const LONGEST = 5 * 60 * 1000;

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Runs one file in a process of its own: some swap the clock or fetch for everything in theirs. */
function runFile(file) {
  return new Promise(resolve => {
    const started = Date.now(),
      child = spawn(process.execPath, [file], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '',
      hangs = false;
    const timer = setTimeout(() => {
      hangs = true;
      child.kill('SIGKILL');
    }, LONGEST);
    child.stdout.setEncoding('utf8').on('data', text => (output += text));
    child.stderr.setEncoding('utf8').on('data', text => (output += text));
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const lines = output.split('\n'),
        passed = lines.filter(l => l.startsWith('ok ')).length,
        failed = lines.filter(l => l.startsWith('FAIL ')),
        wanted = CHECKS[file],
        problems = [...failed];
      if (hangs) problems.push(`stopped after ${LONGEST / 60000} minutes`);
      else if (code !== 0 && !failed.length)
        problems.push(`ended with ${signal || 'code ' + code}:`, ...lines.filter(Boolean).slice(-12));
      if (passed + failed.length < wanted)
        problems.push(`only ${passed + failed.length} of ${wanted} checks were made`);
      resolve({ file, passed, wanted, problems, seconds: (Date.now() - started) / 1000 });
    });
  });
}

function report({ file, passed, wanted, problems, seconds }) {
  const more =
    !problems.length && passed > wanted ? `   (${passed - wanted} new: raise its number in tests/run.js)` : '';
  console.log(
    `${problems.length ? 'FAIL' : 'ok  '} ${file.padEnd(32)} ${String(passed).padStart(4)} passed ${seconds.toFixed(1).padStart(6)} s${more}`,
  );
  for (const line of problems) console.log('       ' + line.slice(0, 600));
}

/** Test files that nobody put on the list above would never run. */
const forgotten = [
  ...readdirSync(ROOT + 'tests')
    .filter(f => f.endsWith('.mjs'))
    .map(f => 'tests/' + f),
  ...readdirSync(ROOT + 'site/server')
    .filter(f => f.endsWith('.test.mjs'))
    .map(f => 'site/server/' + f),
].filter(f => !(f in CHECKS) && !NO_TESTS.includes(f));

const words = process.argv.slice(2),
  files = Object.keys(CHECKS).filter(f => !words.length || words.some(w => f.includes(w))),
  waiting = [...files],
  results = [];
if (!files.length) {
  console.log('No test has that in its name.');
  process.exit(1);
}
const worker = async () => {
  for (let file; (file = waiting.shift());) {
    const result = await runFile(file);
    results.push(result);
    report(result);
  }
};
const started = Date.now();
await Promise.all(Array.from({ length: +process.env.JOBS || availableParallelism() }, worker));

const failed = results.filter(r => r.problems.length).length + forgotten.length;
for (const f of forgotten) console.log(`FAIL ${f} is not on the list in tests/run.js`);
console.log(
  `${results.reduce((sum, r) => sum + r.passed, 0)} checks in ${files.length} files, ${((Date.now() - started) / 1000).toFixed(0)} s: ${failed ? failed + ' FAILED' : 'all passed'}`,
);
process.exit(failed ? 1 : 0);
