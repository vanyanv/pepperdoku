// Whether this player has an account that others can see.
import { E } from '../game.js';
import { people } from './account.js';

/** Signed in, and with a nickname: only then others can see this player. */
export const isSignedIn = () => people.on() && !!E.S.me.name;
