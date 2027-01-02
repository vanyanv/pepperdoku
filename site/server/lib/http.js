// Requests in, answers out: for both functions that the game calls.
import { HEADERS } from '../../../game/config.js';
import { Refuse, badRequest } from './errors.js';

/** The iPhone app's page has this origin. Any program can claim it, so it earns no trust: only a token instead of a cookie, and a small share of the mail. */
const APP = 'capacitor://localhost';
export const isApp = req => req.headers.get('origin') === APP;
const allow = req => ({ Vary: 'Origin', ...(isApp(req) && { 'Access-Control-Allow-Origin': APP }) });
/** A browser asks this before the app's page may call. Everybody else gets an answer that allows nothing. */
export const options = async req =>
  new Response(null, {
    status: 204,
    headers: {
      ...allow(req),
      ...(isApp(req) && {
        'Access-Control-Allow-Headers': `content-type, ${HEADERS.guestKey}, ${HEADERS.appVersion}, authorization`,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
      }),
    },
  });
const version = v =>
  /^\d{1,4}(\.\d{1,4}){0,2}$/.test(v ?? '') ? v.split('.').reduce((a, x, i) => a + x * 1e4 ** (2 - i), 0) : -1;
/** Turns a function's answer, or its refusal, into a response. An answer's `cookie` becomes a header. min: the oldest app that may still call. */
export const handler = (fn, min) => async req => {
  const json = (data, status = 200, cookie) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        ...allow(req),
        ...(cookie && !isApp(req) && { 'Set-Cookie': cookie }),
      },
    });
  try {
    if (isApp(req) && version(req.headers.get(HEADERS.appVersion)) < version(min))
      throw new Refuse('There is a newer PepperDoku. Please update the app.', 426);
    const { cookie, ...data } = await fn(req);
    return json(data, 200, cookie);
  } catch (e) {
    if (e instanceof Refuse) return json({ error: e.message }, e.status);
    console.error('server', e.message);
    return json({ error: 'Pepper’s server is napping. Try again soon.' }, 503);
  }
};
export async function readBody(req, most) {
  const from = req.headers.get('origin'),
    host = req.headers.get('host');
  if (from && host && !isApp(req) && (!URL.canParse(from) || new URL(from).host !== host))
    throw new Refuse('wrong site', 403);
  const t = await req.text();
  if (t.length > most) throw new Refuse('too big', 413);
  if (t.includes('\\u0000')) throw badRequest(); // the database can't hold it
  let b;
  try {
    b = JSON.parse(t);
  } catch {
    throw badRequest();
  }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw badRequest();
  return b;
}

/** The action a request asks for. actions: { name: function }. Only names that were put there count, never what every object has. */
export function pickAction(actions, name) {
  if (typeof name !== 'string' || !Object.hasOwn(actions, name)) throw badRequest();
  return actions[name];
}
/** All actions in one object. Two of the same name would silently switch one of them off, so the server doesn't even start. */
export function joinActions(...groups) {
  const all = {};
  for (const group of groups)
    for (const [name, action] of Object.entries(group)) {
      if (Object.hasOwn(all, name)) throw new Error(`two actions are called ${name}`);
      all[name] = action;
    }
  return all;
}
