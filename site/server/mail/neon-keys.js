// The public keys that show whether a message really comes from the sign-in service.

/** Neon Auth's public keys, kept until an unknown one turns up, and asked for at most once every 10 seconds. */
export const neonKeys = base => {
  let keys = [],
    asked = 0,
    going = null;
  const load = () =>
    (going ??= (async () => {
      asked = Date.now();
      try {
        const r = await fetch(base + '/.well-known/jwks.json', { signal: AbortSignal.timeout(3000) });
        if (!r.ok) throw new Error('keys ' + r.status);
        keys = (await r.json()).keys || [];
      } catch (e) {
        asked = 0;
        throw e;
      }
    })().finally(() => {
      going = null;
    })); // two codes at once wait for the same answer
  return async kid => {
    if (!keys.some(k => k.kid === kid) && (going || Date.now() - asked > 10000)) await load();
    return keys.find(k => k.kid === kid);
  };
};
