// The sign-in service of our database's host: it makes the codes, mails them through mail/webhook.js, and checks them.

/** Talks to its own address, server to server. base: that address. origin: ours. */
export const neonAuth = (base, origin) => async (path, body) => {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const data = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, code: String(data?.code || data?.message || ''), data };
};
