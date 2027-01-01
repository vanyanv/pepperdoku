// Random things that nobody can guess.
import { randomBytes } from 'node:crypto';

export const randomHex = bytes => randomBytes(bytes).toString('hex');
/** The id of a new race or run. */
export const newId = () => randomHex(12);
