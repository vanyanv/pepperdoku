// Words and sentences.

/** Safe inside HTML and inside attributes. For everything that comes from the server, another player or an input. */
export const escapeHtml = text => String(text ?? '').replace(/[&<>"'`]/g, sign => `&#${sign.charCodeAt(0)};`);

/** "a", "a and b", "a, b and c". Nothing for an empty list. */
export const joinWords = words =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** The first letter as a capital. */
export const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
