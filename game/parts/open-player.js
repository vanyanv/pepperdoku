// Opening a player's page from anywhere: from the lists, from a friend's name, from a race. The page itself is in screens/profile/.
// Everybody else's numbers come from the server, which decides what a friend and what a stranger gets (cardbook() in site/server/players/player-page.js).
import { isSignedIn } from '../state/account/is-signed-in.js';
import { $ } from '../lib/dom.js';
import { JUST_PEPPER, pieceById } from '../rules/piece-catalog.js';
import { TITLES, titleOf } from '../rules/ranks.js';
import { settled } from '../ui/settled.js';
import { feel } from '../ui/touch-feel.js';
import { openScreen } from '../ui/open-screen.js';
import { toast } from '../ui/toast.js';
import { currentScreen } from '../ui/current-screen.js';
import { people } from '../state/account/account.js';
import { E } from '../state/game.js';

const TOAST_MS = 4000;

/** The outfit with this id, or Pepper as she is when there is none. */
export function outfitOrPlain(id) {
  const piece = pieceById(id);
  return piece?.outfit ? piece : JUST_PEPPER;
}
/** The card with this id, or null. A * behind it marks a shiny one. */
export function cardById(id) {
  const piece = pieceById(String(id).replace('*', ''));
  return piece?.outfit ? null : piece;
}
/** What the Pepper of this player wears: always the id of an outfit that exists. */
export const wornBy = player => outfitOrPlain(player?.wear).id;

/**
 * Somebody else, from the server's answer, as the profile shows them.
 *   near: false for a stranger, who gets less.   closed: only friends get in.   there: the answer is here
 *   how: levels solved perfectly, with one slip, with more.   perfect: levels and dailies.   title: a place in TITLES
 *   favs: their favorite cards.   has: everything they found.   duel: how the two of you stand
 */
export function playerFromServer(answer) {
  const has = answer.found || { ...answer.own, ...answer.shiny },
    ids = Object.keys(has),
    how = [answer.how?.perfect || 0, answer.how?.one || 0, answer.how?.more || 0],
    perfect = Math.max(answer.perfect || 0, how[0]),
    hasTitle = Number.isInteger(answer.title) && TITLES[answer.title];
  return {
    on: true,
    there: true,
    near: answer.near !== false,
    closed: !!answer.closed,
    name: String(answer.name),
    how,
    perfect,
    title: hasTitle ? answer.title : TITLES.indexOf(titleOf(perfect)),
    levels: Math.max(
      answer.levels || 0,
      how.reduce((sum, count) => sum + count),
    ),
    streak: answer.streak || 0,
    rush: answer.rush || 0,
    cards: ids.filter(cardById).length,
    suits: ids.filter(id => pieceById(id)?.outfit).length,
    wear: wornBy(answer),
    favs: (answer.card || answer.fav || '').split(' ').filter(Boolean),
    has,
    duel: answer.duel,
  };
}

let opened = 0; // counts the pages that were asked for: an answer for an older one is dropped

/** Opens somebody's page: at once with their name, and the rest when it is here. back: where its corner leads. */
export async function openPlayer(name, back = () => openScreen('table')) {
  if (name === E.S.me.name && isSignedIn()) {
    openScreen('who', null, back);
    return;
  }
  const mine = ++opened,
    isStillOpen = () => mine === opened && currentScreen.id === 'who';
  let player = null;
  const answerIsComing = people.book(name); // asked for at once, while the page itself may still be loading
  answerIsComing.catch(() => {}); // heard below
  await openScreen('who', { name }, back);
  if (!isStillOpen()) return; // they went elsewhere, or the page could not be loaded, which the kit has said

  /** The list of friends comes late: then the page is shown again if it changes what you two are. */
  async function checkFriends() {
    await settled();
    if (isStillOpen()) await people.pals();
    const shownAs = player?.near ? 'friend' : '';
    if (isStillOpen() && $('#sheet').hidden && player && people.is(name) && people.is(name) !== shownAs)
      openScreen('who', player, back);
  }
  if (people.on() && !people.known() && isSignedIn()) checkFriends().catch(() => {}); // the page is fine without it

  try {
    const answer = await answerIsComing;
    await settled();
    player = playerFromServer(answer);
    if (isStillOpen()) openScreen('who', player, back);
  } catch (error) {
    await settled();
    if (!isStillOpen()) return;
    back();
    toast(people.why(error), TOAST_MS);
  }
}

/** Said after a yes that came too late: the request was taken back or is gone for another reason, which isn't told. */
export const notWaiting = name => `${name} isn’t on your list any more.`;
/** Says what came of asking somebody to be friends. answer: { name, now }, now: you are friends already. */
export function sayFriends(answer) {
  feel('success', 1);
  toast(answer.now ? `You and ${answer.name} are friends now.` : `Pepper is off to ask ${answer.name}.`, TOAST_MS);
}
