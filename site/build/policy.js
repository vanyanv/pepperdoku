// What a page may load and run (its Content Security Policy). For the website the headers in vercel.json say so, see hosting.js; the app's pages carry it themselves.
import { createHash } from 'node:crypto';
import { fail } from './output.js';
import { API_HOST } from './settings.js';

export const STYLE = /<style>([\s\S]*?)<\/style>/g;
export const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;

/** The fingerprints of the pages' inline styles or scripts, as the policy wants them */
export function fingerprints(tag, ...pages) {
  const all = pages.flatMap(page =>
    [...page.matchAll(tag)].map(([, code]) => ` 'sha256-${createHash('sha256').update(code).digest('base64')}'`),
  );
  return [...new Set(all)].join('');
}

// Named twice: 'self' has not always covered capacitor: addresses
const APP_OWN = "'self' capacitor://localhost";

/** The app's page with its policy in it: no server sends headers there. online: may it talk to the server and show a page in a frame? */
export function withPolicy(page, name, { online = false } = {}) {
  const policy = [
    `default-src 'none'`,
    `script-src ${APP_OWN}${fingerprints(INLINE_SCRIPT, page)}`,
    `worker-src ${APP_OWN}`,
    `style-src ${APP_OWN} 'unsafe-inline'`,
    `style-src-elem ${APP_OWN}${fingerprints(STYLE, page)}`,
    `style-src-attr 'unsafe-inline'`,
    `img-src ${APP_OWN} data: blob:`,
    `media-src ${APP_OWN} blob:`,
    `font-src ${APP_OWN}`,
    online ? `connect-src ${APP_OWN} ${API_HOST}; frame-src ${APP_OWN}` : `connect-src ${APP_OWN}`,
    `base-uri 'none'`,
    `form-action 'none'`,
  ].join('; ');
  const mark = /<meta charset="utf-8"\s*\/?>/i;
  if (!mark.test(page)) fail(`${name} has no <meta charset="utf-8"> to put the policy after`);
  return page.replace(mark, m => `${m}<meta http-equiv="Content-Security-Policy" content="${policy}">`);
}
/** Inline handlers are what the policy blocks without a word in the page. */
export const warnOfHandlers = (html, name) => {
  if (/<[^>]+\son[a-z]+\s*=\s*"/i.test(html.replace(INLINE_SCRIPT, '')))
    console.warn(`! ${name} has inline event handlers, which the CSP blocks`);
};
