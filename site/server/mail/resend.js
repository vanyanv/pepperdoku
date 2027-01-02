// Sends mail through Resend.

/** The same `id` never sends twice, so a repeated hand-over is safe. */
export const resend = (key, from) => async (to, mail, id) => {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': id },
    body: JSON.stringify({ from, to: [to], ...mail }),
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw new Error(`mail ${r.status} ${(await r.json().catch(() => null))?.name || ''}`);
};
