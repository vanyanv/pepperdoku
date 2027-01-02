// Builds the site for a test. Most tests take a built folder, so that one build serves them all (tests/browser/run.js does that).
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const ROOT = path.join(__dirname, '../..');

/** Who the built game says it is. Links that are shared begin with the address, and the tests look at them. */
const AS_ON_THE_SITE = { SITE_URL: 'https://pepperdoku.vercel.app/', SUPPORT_EMAIL: 'help@example.com', APP: '' };

/** A new empty folder that is gone again when the test ends. */
const tempFolder = name => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), `pd-${name}-`));
  process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};

/** Builds the site and gives the folder it is in. env: settings of site/build.mjs. site: the site folder of another version. */
const build = (env = {}, { out = path.join(tempFolder('build'), 'v'), site = path.join(ROOT, 'site') } = {}) => {
  execFileSync(process.execPath, [path.join(site, 'build.mjs')], {
    env: { ...process.env, ...AS_ON_THE_SITE, ...env, OUT: out },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return out;
};

/** The game's source as it was at a commit, in a folder where it can be built. */
const sourceAt = (commit, folder) => {
  fs.mkdirSync(folder, { recursive: true });
  const packed = execFileSync('git', ['-C', ROOT, 'archive', commit, 'site', 'game', 'CHANGELOG.md'], {
    maxBuffer: 1e9,
  });
  execFileSync('tar', ['x', '-C', folder], { input: packed });
  fs.symlinkSync(path.join(ROOT, 'site/node_modules'), path.join(folder, 'site/node_modules'));
  return folder;
};

/** The version before 2.0 that players may still have on their phones: 1.20.1. */
const OLD_VERSION = '586e246';

module.exports = { ROOT, OLD_VERSION, tempFolder, build, sourceAt };
