// Which news a player has read, and which of it is true for them. It loads together with the News page: data/news-list.js is long, so nothing of the start may import this.
import { isSignedIn } from './account/is-signed-in.js';
import { dayInWords } from '../lib/dates.js';
import { presentForJoining } from '../rules/packs/prices.js';
import { NEWS } from '../data/news-list.js';
import { numberWord } from '../lib/numbers.js';
import { people } from './account/account.js';
import { cards } from './collection/collection.js';
import { E } from './game.js';

/** Who has what a line of the news may be about. A limit of age belongs here, to the feature, so no line can forget it. */
const FEATURES = {
  leaderboard: () => people.api,
  account: () => people.on(),
  nickname: isSignedIn,
  friends: () => people.on() && !people.young(),
  duel: () => people.api && !people.young() && people.duels,
  report: () => people.api && !people.young(),
  freePacks: () => cards.free > 0,
  packsForJoining: () => people.api && !people.on() && !people.young() && !!presentForJoining(),
};
/** What stands for the words in braces. */
const FILL = {
  '{your free packs}': () => `${numberWord(cards.free)} ${cards.free === 1 ? 'pack' : 'packs'}`,
  '{packs for joining}': () => `${numberWord(presentForJoining().packs)} packs`,
  '{the last day for them}': () => dayInWords(presentForJoining().lastDay),
  '{and the others}': () => (people.duels && !people.young() ? ', Endless and 1v1' : ' and Endless'),
};
const fill = text => text.replace(/\{[^}]+\}/g, words => FILL[words]());

/** The lines of a version that are true for this player right now. */
export const items = version => version.items.filter(item => !item.feature || FEATURES[item.feature]());
/** A line as this player reads it. */
export const wordsOf = item => ({ name: fill(item.name), text: fill(item.text) });

const isNewer = (a, b) => {
  const one = a.split('.'),
    other = b.split('.');
  for (let i = 0; i < 3; i++) if (+one[i] !== +other[i]) return (+one[i] || 0) > (+other[i] || 0);
  return false;
};
/** The versions somebody hasn't read about yet, newest first. seen: the last one they have. */
export const since = (seen, list = NEWS) => list.filter(version => isNewer(version.v, seen || '0'));

const hasPlayed = () => {
  const s = E.S;
  return !!(
    s.lvl ||
    s.naps ||
    s.endless.won ||
    s.rush.runs ||
    s.cards.log ||
    Object.keys(s.daily).length ||
    Object.keys(s.cur).length ||
    s.acct.on
  );
};
/** Somebody who was never here. main.js asks nearly the same before this file is there. */
export const newcomer = () => !E.S.seen && !hasPlayed();
const MOST_TO_READ = 3; // somebody who was away for long isn't asked to open forty of them

/** News this player hasn't read, for the dot on the Menu button: the newest few, and the newest with a letter. A new player has none: old news is not news to them. */
export function unread() {
  if (newcomer()) return [];
  const news = since(E.S.seen).filter(version => items(version).length),
    letter = news.find(version => version.letter);
  return news.filter((version, i) => (i < MOST_TO_READ || version === letter) && !E.S.news.includes(version.v));
}
/** These versions were opened. `seen` moves on with the last of them. */
export function read(...versions) {
  E.S.news = [...new Set([...E.S.news, ...versions.map(version => version.v)])];
  if (!unread().length) return readAll();
  E.saveNow();
  E.emit('news');
}
/** From now on everything up to this version counts as read. */
export function readAll() {
  if (E.S.seen !== E.VERSION || E.S.news.length) {
    E.S.seen = E.VERSION;
    E.S.news = [];
    E.saveNow();
  }
  E.emit('news');
}
