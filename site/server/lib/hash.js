// Scrambled words. The texts that go in and the lengths that are kept are written in the database and in saved games: none of them may ever change.
import { createHash } from 'node:crypto';
import { Refuse } from './errors.js';

export const hash = text => createHash('sha256').update(text).digest('hex');
/** The name of a row in the table hits. */
export const shortHash = text => hash(text).slice(0, 32);
/** A guest's id, from the random key that their browser keeps. */
export const guestId = key => {
  if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) throw new Refuse('bad key');
  return hash('player:' + key);
};
/** How one player is known to another besides the nickname, which can change. Everybody gets another one for the same player, so it tells nothing to anybody else. */
export const pairId = (salt, me, you) => hash(`${salt}:pair:${me}:${you}`).slice(0, 12);
