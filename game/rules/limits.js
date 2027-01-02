// How long and how many: what the server turns down, and the game therefore never sends. Limits that only the server knows, like tries per hour, are in site/server.
// Prices and penalties are in points.js and rules/packs/, times of a 1v1 in duel-timing.js.

/** Letters a nickname has. Counted as people see them, so a letter that takes two places in text is still one. */
export const NICKNAME_LEAST = 2,
  NICKNAME_MOST = 14;
/** Somebody else's nickname as it is sent, in places of text. More than a nickname can have, for letters that take several places. */
export const SENT_NAME_MOST = 40;

/** What somebody can say is wrong with the game. Words for them are in the menu. */
export const TROUBLE_KINDS = ['load', 'board', 'cards', 'sign', 'look', 'other'];
/** Characters a player can add to it. */
export const TROUBLE_TEXT_MOST = 400;

/** Players somebody has hidden from their lists. The latest stay. */
export const HIDDEN_PLAYERS_MOST = 500;

/** Digits of the code that comes by email. */
export const LOGIN_CODE_DIGITS = 6;
/** Characters of the code in a friend's link. */
export const FRIEND_CODE_LENGTH = 10;

/** Moves of one daily or level the server reads. */
export const MOVES_MOST = 600;
/** The game stops writing moves down a little earlier, so what it sends is never refused. */
export const MOVES_KEPT = 590;
/** Moves of a running daily that are sent at once. */
export const MOVES_AT_ONCE = 100;
/** Finished levels that are sent at once. */
export const LEVELS_AT_ONCE = 40;

/** Characters in the log of the old chests. Everything they ever held follows from it. The log of the packs may be longer, see LONGEST_LOG in packs/pack-log.js. */
export const CHEST_LOG_MOST = 60000;
