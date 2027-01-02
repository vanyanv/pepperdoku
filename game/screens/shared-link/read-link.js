// What the address of a shared link is about. Anybody can type one, so only known ids and numbers in a sane range count.
import { DAY_MS, isDay, localDay } from '../../lib/dates.js';
import { FIRST_DAY } from '../../rules/calendar.js';
import { isFamily, pieceById } from '../../rules/piece-catalog.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';

const SECONDS_MOST = 86399, // a day, less one
  LEVEL_MOST = 99999,
  BOARDS_MOST = 999;

/** A number as it stands in a link: 0 when it is left out, NaN when it is no number or too large. */
function readNumber(text, most) {
  if (text == null) return 0;
  return /^[1-9]\d{0,5}$/.test(text) && +text <= most ? +text : NaN;
}
/** The day may be tomorrow: it is already there for whoever sent it from further east. */
const canBePlayed = day => isDay(day) && day >= FIRST_DAY && day <= localDay(new Date(Date.now() + DAY_MS));
const isGrownUp = () => !people.young();

/** By kind: how many parts it may have, and what they say. Null when they say nothing. */
const KINDS = {
  daily: {
    parts: [0, 2],
    read: ([day = localDay(), seconds]) =>
      canBePlayed(day) ? { day, seconds: readNumber(seconds, SECONDS_MOST) } : null,
  },
  level: {
    parts: [1, 2],
    read: ([level, seconds]) => ({
      level: readNumber(level, LEVEL_MOST),
      seconds: readNumber(seconds, SECONDS_MOST),
    }),
  },
  rush: { parts: [0, 1], read: ([boards]) => ({ boards: readNumber(boards, BOARDS_MOST) }) },
  hardcore: { parts: [0, 1], read: ([boards]) => ({ boards: readNumber(boards, BOARDS_MOST) }) },
  endless: { parts: [0, 0], read: () => ({}) },
  secret: { parts: [0, 0], read: () => ({}) },
  duel: { parts: [0, 0], read: () => (people.duels && isGrownUp() ? {} : null) },
  week: { parts: [0, 0], read: () => (people.api && isGrownUp() ? {} : null) },
  month: { parts: [0, 0], read: () => (people.api && isGrownUp() ? {} : null) },
};

/** A card or an outfit by its id. Of the family it is never said who. */
function readPiece(id) {
  const piece = pieceById(id);
  if (!piece) return null;
  const isPrize = piece.pack < 0,
    canBeShown = piece.by && (cards.prizes || cards.own(id));
  if (isPrize && !canBeShown) return null;
  return isFamily(piece) ? { kind: 'secret' } : { kind: 'piece', piece };
}

/**
 * 'level.342.68', as it stands behind #see= : { kind, … } with day, level, boards, seconds or piece. Null when it is nothing we know.
 * The links are made by linkTo() in start/test-names.js, and stay in chats for years: what is understood here has to be understood for good.
 */
export function readLink(text) {
  const [kind, ...parts] = String(text).split('.');
  if (!Object.hasOwn(KINDS, kind)) return parts.length ? null : readPiece(kind);
  const {
    parts: [fewest, most],
    read,
  } = KINDS[kind];
  if (parts.length < fewest || parts.length > most) return null;
  const found = read(parts);
  return found && !Object.values(found).some(Number.isNaN) ? { kind, ...found } : null;
}
