// Runs the browser tests one after another, and prints one line for each file.
// npm run test:browser                     all of them, which takes over an hour: meant for the night before a release
// npm run test:browser -- duel share       only the files with one of these words in their name
// It builds the game once when a file needs a built folder; BUILT=folder uses one that is there already.
// It fails when a check fails, when a file crashes or hangs, and when a file made fewer checks than it should: a test that stops half-way must not look fine.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../lib/build.cjs';

/** Every file: how many checks it makes, and whether it is given the built game. New checks? Raise the number. */
const FILES = {
  kit: { checks: 61 },
  first: { checks: 41 },
  modes: { checks: 43 },
  journey: { checks: 82 },
  rules: { checks: 48 },
  answers: { checks: 61 },
  moment: { checks: 64 },
  pages: { checks: 53 },
  shell: { checks: 74 },
  ways: { checks: 53 },
  screens: { checks: 111 },
  play: { checks: 190 },
  quick: { checks: 20, built: true },
  night: { checks: 214 },
  hardcore: { checks: 121, built: true },
  'share-scores': { checks: 197, built: true },
  duel: { checks: 378, built: true },
  'share-cards': { checks: 526, built: true },
  whole: { checks: 178, built: true },
  social: { checks: 1032 },
  shop: { checks: 678 },
  turn: { checks: 125 },
  start: { checks: 31, built: true },
  upgrade: { checks: 28 },
};
/** These print what they find in words of their own, so only the way they end counts. */
const OWN_WORDS = ['fit'];
/** A file that takes longer than this hangs. */
const LONGEST = 40 * 60 * 1000;

const HERE = fileURLToPath(new URL('.', import.meta.url)),
  ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Ends a test together with the browsers and servers it started. */
function endAll(child) {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    // it is gone already
  }
}

/** Runs one file in a process group of its own, and says what was wrong with it. */
function runFile(name, built) {
  return new Promise(resolve => {
    const started = Date.now(),
      wanted = FILES[name]?.checks ?? 0,
      child = spawn(process.execPath, [`${HERE}${name}.cjs`, ...(built ? [built] : [])], {
        cwd: ROOT,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, LOUD: '1' },
      });
    let output = '',
      hangs = false;
    const timer = setTimeout(() => {
      hangs = true;
      endAll(child);
    }, LONGEST);
    child.stdout.setEncoding('utf8').on('data', text => (output += text));
    child.stderr.setEncoding('utf8').on('data', text => (output += text));
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      endAll(child);
      const lines = output.split('\n'),
        passed = lines.filter(line => /^ *ok /.test(line)).length,
        failed = lines.filter(line => /^ *FAIL /.test(line)),
        made = passed + failed.length,
        problems = [...failed];
      if (hangs) problems.push(`stopped after ${LONGEST / 60000} minutes`);
      else if (code !== 0 && !failed.length)
        problems.push(`ended with ${signal || 'code ' + code}:`, ...lines.filter(Boolean).slice(-12));
      if (made < wanted) problems.push(`only ${made} of ${wanted} checks were made`);
      resolve({ passed, wanted, problems, seconds: (Date.now() - started) / 1000 });
    });
  });
}

/** One line for a file, and one below it for everything that was wrong. */
function print(name, { passed, wanted, problems, seconds }) {
  const more = passed > wanted && wanted ? `   (${passed - wanted} new: raise its number in tests/browser/run.js)` : '';
  console.log(
    `${problems.length ? 'FAIL' : 'ok  '} ${name.padEnd(14)} ${String(passed).padStart(4)} passed ${seconds.toFixed(0).padStart(5)} s${problems.length ? '' : more}`,
  );
  for (const line of problems) console.log('       ' + line.trim().slice(0, 600));
}

const all = [...Object.keys(FILES), ...OWN_WORDS],
  words = process.argv.slice(2),
  names = all.filter(name => !words.length || words.some(word => name.includes(word))),
  forgotten = readdirSync(HERE)
    .filter(file => file.endsWith('.cjs'))
    .map(file => file.replace('.cjs', ''))
    .filter(name => !all.includes(name));
if (!names.length) {
  console.log(`No browser test has that in its name. There are: ${all.join(', ')}`);
  process.exit(1);
}

let built = process.env.BUILT;
if (!built && names.some(name => FILES[name]?.built)) {
  console.log('Building the game …');
  built = build();
}
const broken = [];
for (const name of names) {
  const result = await runFile(name, FILES[name]?.built && built);
  print(name, result);
  if (result.problems.length) broken.push(name);
}
for (const name of forgotten) console.log(`FAIL ${name} is not on the list in tests/browser/run.js`);
console.log(
  broken.length || forgotten.length
    ? `${broken.length} of ${names.length} files FAILED${broken.length ? ': ' + broken.join(', ') : ''}`
    : `${names.length} files: all passed`,
);
process.exit(broken.length || forgotten.length ? 1 : 0);
