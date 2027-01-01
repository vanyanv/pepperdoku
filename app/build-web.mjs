// Puts the game into www/ for the app, and the app's id and version where Xcode reads them. "npm run sync" does this first.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(p, import.meta.url));
const { appId } = JSON.parse(readFileSync(at('capacitor.config.json'), 'utf8'));
const version = /VERSION\s*=\s*'(\d+\.\d+\.\d+)'/.exec(readFileSync(at('../game/engine.js'), 'utf8'))?.[1];
if (!version || !/^[A-Za-z0-9.-]+$/.test(appId))
  throw new Error('No usable version in engine.js, or appId in capacitor.config.json');
if (!existsSync(at('../site/node_modules/esbuild'))) throw new Error('Run "npm ci" in the site folder first');

const env = {
  ...process.env,
  APP: '1',
  OUT: at('www'),
  API_URL: process.env.API_URL || 'https://pepperdoku.vercel.app',
};
execFileSync(process.execPath, [at('../site/build.mjs')], { env, stdio: 'inherit' });
writeFileSync(
  at('ios/App/App.generated.xcconfig'),
  `// Written by app/build-web.mjs. Don't edit.\nPEPPER_APP_ID = ${appId}\nPEPPER_VERSION = ${version}\n`,
);
