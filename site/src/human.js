// Vercel's bot check, in one lazy file. The game asks for a ticket right before it asks for a sign-in email.
// The package wants to wrap fetch for the whole page. Here it wraps a stand-in that only hands back the headers it adds.
import { initBotId } from 'botid/client/core';

const real = window.fetch,
  X = XMLHttpRequest.prototype,
  { open, send, setRequestHeader } = X;
window.fetch = async (_, o) => Object.fromEntries(new Headers(o?.headers));
let ask;
try {
  initBotId({ protect: [{ path: '/api/account', method: 'POST' }] });
  ask = window.fetch;
} finally {
  window.fetch = real;
  Object.assign(X, { open, send, setRequestHeader });
}

/** The headers that let the server tell a player's browser from a script. */
export async function ticket() {
  const h = await ask('/api/account', { method: 'POST' }),
    out = {};
  for (const k of ['x-is-human', 'x-path', 'x-method']) if (typeof h?.[k] === 'string') out[k] = h[k];
  return out;
}
