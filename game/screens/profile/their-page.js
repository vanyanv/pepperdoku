// Somebody else's page. A friend gets all of it, a stranger less, and until the server has answered there is only the name.
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { cardById, notWaiting, openPlayer, outfitOrPlain, sayFriends } from '../../parts/open-player.js';
import { TITLES } from '../../rules/ranks.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { pressButton } from '../../ui/press-button.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { wireTabPanels, tabPanels } from '../../ui/tabs.js';
import { toast } from '../../ui/toast.js';
import { currentScreen } from '../../ui/current-screen.js';
import { join } from '../../parts/join.js';
import { askWhatToDo } from './friend-actions.js';
import {
  FRIENDS_INK,
  LOCK,
  cardFan,
  favoriteCards,
  hero,
  longTitleClass,
  onward,
  playerFacts,
  section,
} from './page-pieces.js';
import { compareSection, fitsInLine, youTwoSection } from './their-page-sections.js';

/** What you two are: 'friend', 'sent' (you asked), 'asks' (they asked) or ''. The server knows before the list of friends is here. */
function relationTo(player) {
  if (player.as) return player.as === 'friend' ? 'friend' : '';
  return people.is(player.name) || (player.near ? 'friend' : '');
}

/* ---------- what is on it ---------- */

function strangerBody(player) {
  if (player.closed)
    return `<p class="pf-shut">${LOCK}<span>${escapeHtml(player.name)} keeps this page for friends.</span></p>`;
  const favorites = favoriteCards(player);
  return `<div class="pf-only"><b>${formatNumber(player.levels)}</b><span>${player.levels === 1 ? 'level' : 'levels'} solved</span></div>${favorites.length ? `<div class="pf-favs"><h2>Favorite cards</h2>${cardFan(favorites)}</div>` : ''}`;
}
/** newCards: how many of theirs you don't have. */
function friendBody(player, newCards) {
  const { as } = player,
    name = escapeHtml(player.name),
    outfit = outfitOrPlain(player.wear),
    favorites = favoriteCards(player),
    theirCards =
      as || !newCards
        ? ''
        : section('pink', 'Their cards', onward('book', `${counted(newCards, 'card')} you don’t have`));
  return tabPanels(`they ${name}`, [
    [
      'Page',
      outfit.ink,
      `${hero(name, outfit.id)}${playerFacts(player)}${favorites.length ? section('paper', 'Favorite cards', cardFan(favorites), '', 'favs') : ''}`,
    ],
    ['You two', FRIENDS_INK, as ? '' : youTwoSection(player)],
    [as ? 'Numbers' : 'Compare', 'paper', `${compareSection(player)}${theirCards}`],
  ]);
}
function bodyOf(player, newCards) {
  if (player.there && player.near) return friendBody(player, newCards);
  const top = hero(escapeHtml(player.name), outfitOrPlain(player.wear).id);
  return `<div class="page">${top}${player.there ? strangerBody(player) : ''}</div>`;
}

/* ---------- the words and the buttons ---------- */

function titleOf(player) {
  if (!player.there) return 'One moment…';
  return player.closed ? 'For friends' : TITLES[player.title].name;
}
function noteOf(player, relation) {
  const name = escapeHtml(player.name);
  if (!player.there) return 'Pepper is fetching their page.';
  if (player.as) return player.as === 'friend' ? 'This is what a friend sees.' : 'This is what anybody sees.';
  if (relation === 'friend') return fitsInLine(player.name) ? `${name} is your friend.` : 'You two are friends.';
  if (relation === 'sent') return `${name} has to say yes first.`;
  return relation === 'asks' ? `${name} wants to be friends.` : 'Friends see more of each other.';
}
/** The button that asks somebody to be friends, or says yes to them. */
function friendAct(player, relation, back, again) {
  const isAnswer = relation === 'asks';
  function ask(button) {
    if (!isSignedIn()) {
      join(again, again);
      return;
    }
    pressButton(button, async () => {
      const answer = await (isAnswer ? people.answer(player.name, true) : people.ask(player.name));
      if (isAnswer && people.is(player.name) !== 'friend') toast(notWaiting(player.name));
      else sayFriends(isAnswer ? { name: player.name, now: true } : answer);
      if (currentScreen.id !== 'who') return;
      // a friend's page has more on it
      if (isAnswer || answer.now) openPlayer(player.name, back);
      else again();
    });
  }
  if (relation === 'sent') return ['Asked', ask, 'go off'];
  return [isAnswer ? 'Yes, friends' : 'Ask to be friends', ask, 'go'];
}
function actsOf(player, relation, back, again) {
  if (player.as) return [['Done', back]];
  if (!player.there) return [['One moment…', () => {}, 'go off']];
  const more = ['More', () => askWhatToDo(player.name, relation === 'friend', back)];
  if (people.young()) return [more];
  if (relation !== 'friend') return [friendAct(player, relation, back, again), more];
  const book = player.near
    ? [['Their cards', () => openScreen('theirs', player, again), people.duels ? undefined : 'go']]
    : [];
  if (!people.duels) return [...book, more];
  const hasRaced = player.duel?.won || player.duel?.lost;
  return [[hasRaced ? 'Race again' : '1v1', () => openScreen('rivals', player.name), 'go'], ...book, more];
}

/** The view for go('who', player). player: from playerFromServer(), or only { name } while it is on its way. */
export function theirPage(player, back) {
  const { there, near, closed } = player,
    isWhole = there && near,
    relation = relationTo(player),
    again = () => openScreen('who', player, back),
    newCards = isWhole ? Object.keys(player.has).filter(id => cardById(id) && !cards.own(id)).length : 0;
  return {
    ink: there ? outfitOrPlain(player.wear).ink : 'tomato',
    cls: `player${isWhole ? ' long' : ''}${there && !closed ? longTitleClass(player.title) : ''}`,
    title: titleOf(player),
    back,
    note: noteOf(player, relation),
    body: bodyOf(player, newCards),
    acts: actsOf(player, relation, back, again),
    wire: page => {
      wireTabPanels(page);
      onEach(page, '[data-c]', button =>
        openScreen(
          'one',
          button.dataset.c,
          again,
          favoriteCards(player).map(card => card.id),
          { name: player.name },
        ),
      );
      onEach(page, '[data-k]', button => {
        feel('light', 1);
        if (button.dataset.k === 'race') openScreen('rivals', player.name);
        else openScreen('theirs', player, again, newCards > 0);
      });
    },
  };
}
