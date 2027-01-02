// What the player has found and not looked at yet: it says "New" until its large picture was open, also after the game was closed.
//
//   s.unseen  { ids, at }   ids: of cards and outfits with a space between them, the newest last. at: when that changed last
// It goes along with the account. The server keeps a field it doesn't know as long as it is under 1000 characters, so the list never gets longer.

const LONGEST = 900; // characters of ids

const idsOf = s => (s.unseen.ids ? s.unseen.ids.split(' ') : []);
function write(s, ids, at) {
  let text = ids.join(' ');
  while (text.length > LONGEST) text = text.slice(text.indexOf(' ') + 1);
  s.unseen = { ids: text, at };
}

export const isUnseen = (s, id) => idsOf(s).includes(id);
/** These were just found. */
export function addUnseen(s, ids, at) {
  if (ids.length) write(s, [...idsOf(s).filter(id => !ids.includes(id)), ...ids], at);
}
/** The player has looked at it. Answers whether it was new. */
export function dropUnseen(s, id, at) {
  if (!isUnseen(s, id)) return false;
  write(
    s,
    idsOf(s).filter(other => other !== id),
    at,
  );
  return true;
}
/** Of this device's list and the account's the later one stays. */
export function mergeUnseen(s, theirs) {
  if (theirs?.at > s.unseen.at && typeof theirs.ids === 'string')
    write(s, theirs.ids.split(' ').filter(Boolean), theirs.at);
}
