// What this build is asked for: everything that comes from the command line's environment, read in one place. build.mjs explains each one.
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail } from './output.js';

const env = process.env;

/** site/ */
export const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** The website's own files: icons, the offline worker, the privacy page ... */
export const OWN = join(ROOT, 'src');
/** The game's folder */
export const GAME = realpathSync(env.GAME || join(ROOT, '../game'));
/** Is it another copy of the game than the one in this repo? */
export const IS_COPY = !!env.GAME;
/** Where the result goes */
export const OUT = env.OUT || join(ROOT, 'dist');
/** Is it the website itself, and not a build somewhere else to look at? Only then are vercel.json and the server written. */
export const IS_RELEASE = !env.OUT;
/** Is it the iPhone app's files? */
export const IS_APP = !!env.APP;
/** The app only: where its server is, without a path */
export const API_HOST = IS_APP ? new URL(env.API_URL || 'http://missing').origin : '';
/** The website's full address with a slash at the end, or '' */
export const SITE = !IS_APP && env.SITE_URL ? new URL(env.SITE_URL.replace(/\/*$/, '/')).href : '';
export const SUPPORT_EMAIL = env.SUPPORT_EMAIL || '';
export const HAS_DUELS = env.DUEL !== '0';
/** Any text: a build with another one is another version, even if nothing else changed */
export const RELEASE = env.RELEASE || '';

if (IS_APP && IS_RELEASE) fail('The app build needs OUT, so it never replaces the website in dist/');
if (IS_APP && !API_HOST.startsWith('https://')) fail('The app build needs API_URL, the https address of the website');
