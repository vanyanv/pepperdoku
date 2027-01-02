// The buttons below the leaderboard: what helps you up on this list comes first. Each is [words, what it does, look], see buttonRow() in ui/buttons.js.
import { counted, formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { inviteFriend } from '../../parts/invite-friend.js';
import { join } from '../../parts/join.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { choice, hasPlayedToday, isFriendsList } from './leaderboard-choice.js';
import { hasOthers, myRow, neighbours } from './leaderboard-places.js';
import { shareOffer } from './leaderboard-share.js';

const SHORT_NAME = 9; // "Race" and a name with fewer letters fit on a button
const main = ([words, act]) => [words, act, 'go'];

const playLevel = (isShort = false) => [
  `${isShort ? 'Level' : 'Play level'} ${formatNumber(E.S.lvl + 1)}`,
  () => E.play(),
];
/** Requests that wait for an answer, or a new friend. */
function friendButton() {
  const { asks } = people.me();
  return asks
    ? [counted(asks, 'request'), () => openScreen('asks', 'asks', () => openScreen('table'))]
    : ['Add a friend', inviteFriend];
}
/** A list of buttons: one, or none when there is nothing to share. */
function shareButtons(list) {
  const offer = shareOffer(list);
  if (!offer) return [];
  const share = () => {
    if (list?.ends && Date.now() > list.ends) {
      toast('That week is over, and a new one has begun.', 4000);
      openScreen('table');
    } else offer.card.send(offer.text, offer.to);
  };
  return [['Share', share]];
}

function dayButtons(list) {
  const pastDays = ['Past days', () => openScreen('month')];
  if (!hasPlayedToday()) return [['Play today’s', () => E.playDaily(), 'go'], pastDays, friendButton()];
  const me = myRow(list),
    near = isFriendsList() && people.duels && me?.rank && neighbours(list, me, 'day'),
    rival = near && (near.up || near.even || near.down);
  if (!rival) {
    const share = shareButtons(list);
    return [main(playLevel(share.length > 0)), ...share, pastDays, friendButton()];
  }
  const words = rival.name.length < SHORT_NAME ? `Race ${escapeHtml(rival.name)}` : '1v1';
  return [[words, () => openScreen('rivals', rival.name), 'go'], ...shareButtons(list), pastDays, friendButton()];
}
function pointsButtons(list) {
  const share = shareButtons(list),
    isFull = share.length > 0 && people.duels; // four buttons need short words
  return [
    main(playLevel(isFull)),
    ...(people.duels ? [['1v1', () => openScreen('rivals')]] : []),
    ...share,
    friendButton(),
  ];
}

/** list: the server's answer for the open list, when it is here. */
export function leaderboardButtons(list) {
  if (people.young()) return [['Play', () => goHome(0), 'go']];
  if (!people.on()) {
    const comeBack = () => openScreen('table');
    return [['Sign up or log in', () => join(comeBack, comeBack), 'go']];
  }
  if (isFriendsList() && list && !hasOthers(list)) return [main(friendButton()), playLevel()];
  if (choice.span === 'hard')
    return [['Start a run', () => openScreen('hardcore'), 'go'], ...shareButtons(list), friendButton()];
  return choice.span === 'day' ? dayButtons(list) : pointsButtons(list);
}
