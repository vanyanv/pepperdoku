// The two cookies, and how the app, which has none, sends the same things. A cookie never counts for the app.
import { isApp } from '../lib/http.js';
import { hash } from '../lib/hash.js';

/** pd: the session. pg: the pass that came with a code, see code-pass.js. The names stay, or everybody would be signed out. */
const SESSION = 'pd';
export const PASS = 'pg';
export const cookie = (value, seconds, name = SESSION) =>
  `${name}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`;
/** How a session is written down: whoever reads the database can't sign in with it. */
export const sessionKey = token => hash('session:' + token);
/** The key of the request's session, or '' when there is none. */
export function readSession(req) {
  const found =
    (!isApp(req) && /(?:^|;\s*)pd=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie') || '')) ||
    /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '');
  return found ? sessionKey(found[1]) : '';
}
/** The pass, as it was sent. body: of the request. */
export const readPass = (req, body) =>
  (isApp(req)
    ? typeof body.pass === 'string' && body.pass
    : /(?:^|;\s*)pg=([\w.]{40,60})(?:;|$)/.exec(req.headers.get('cookie') || '')?.[1]) || '';
