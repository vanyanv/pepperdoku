// Email addresses as players type them.
import { Refuse } from '../lib/errors.js';

/** The address as it is kept, or a refusal. */
export function emailOf(text) {
  const s = String(text ?? '')
    .trim()
    .toLowerCase();
  if (s.length > 200 || /\p{Cc}/u.test(s) || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(s))
    throw new Refuse('That email doesn’t look right.');
  return s;
}
