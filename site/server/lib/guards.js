// Who may do something.
import { Refuse, signedOut } from './errors.js';

/** The account, or a refusal when nobody is signed in. */
export function needAccount(account) {
  if (!account) throw signedOut();
  return account;
}
/** The same, and it has to have a nickname, for whatever others get to see. why: what the player is told. */
export function needNickname(account, why = 'Pick a nickname first, so your friends know who you are.') {
  if (!needAccount(account).name) throw new Refuse(why);
  return account;
}
