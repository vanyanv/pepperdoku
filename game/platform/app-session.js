// Who is signed in, in the iPhone app: the session is only ever in the keychain and in memory.
import { call, callQuietly } from './capacitor.js';

const KEY = 'session';
const SESSION = /^[0-9a-f]{64}$/;

let token; // undefined: not read yet, null: there is none
let asking = null;
let isUnkept = false; // the keychain has not taken the last change yet

function store() {
  isUnkept = false;
  const stored = token;
  const answer = stored
    ? call('Pepper', 'keychainSet', { key: KEY, value: stored })
    : call('Pepper', 'keychainRemove', { key: KEY });
  // the next call to the server tries again
  answer.catch(() => {
    if (token === stored) isUnkept = true;
  });
}

async function readKeychain() {
  const answer = await call('Pepper', 'keychainGet', { key: KEY });
  if (token === undefined) token = SESSION.test(answer?.value) ? answer.value : null;
  return token;
}

/** The session, or null. Rejects when the keychain doesn't answer: that is not the same as no session. */
export function readSession() {
  if (token === undefined)
    return (asking ??= readKeychain().finally(() => {
      asking = null;
    }));
  if (isUnkept) store();
  return Promise.resolve(token);
}

/** Keeps a new session, or none after signing out. */
export function keepSession(session) {
  token = session || null;
  store();
}

/** The keychain outlives the app. After a fresh install it may still hold the session of the one before. */
export function forgetOldSession() {
  if (!token) callQuietly('Pepper', 'keychainRemove', { key: KEY });
}
