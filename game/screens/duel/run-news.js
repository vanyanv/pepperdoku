// A run that was left for a friend has ended: telling the player, once, and paying for a win.
import { MODE_TREATS_A_DAY, RACE_TREATS } from '../../rules/packs/treats.js';
import { counted } from '../../lib/numbers.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { audio } from '../../sound/game-sounds.js';
import { feel } from '../../ui/touch-feel.js';
import { refreshHome } from '../../ui/home-slot.js';
import { duelState } from './duel-state.js';
import { raceTime, timeToGo } from './duel-words.js';

/** What a friend's row says about the run that has ended, by the friend's id. */
export const endedRuns = new Map();

/** What the poster on the home screen says: how my run ended, else that somebody has left one for me, else nothing. */
function posterNews({ news, friends }) {
  const ended = news?.[0];
  if (ended) {
    const times = { mine: raceTime(ended.me), theirs: raceTime(ended.them) };
    if (ended.won !== 'me')
      return { big: '1v1', note: `${ended.name} beat your run, ${times.theirs} to ${times.mine}.` };
    const pays = (cards.today || 0) < MODE_TREATS_A_DAY;
    return {
      big: pays ? `+${RACE_TREATS}` : 'Won',
      note: `${ended.name} couldn’t beat your ${times.mine}.${pays ? ` ${RACE_TREATS} treats are yours.` : ''}`,
    };
  }
  const friend = friends.find(friend => friend.theirs);
  return friend ? { big: '1v1', note: `${friend.name} left you a race. ${timeToGo(friend.theirs.left)}.` } : null;
}

/** Puts that where the home screen looks for it. True when it is something new. */
export function updateRunPoster() {
  const before = JSON.stringify(people.run);
  people.run = posterNews(duelState.friendList);
  return before !== JSON.stringify(people.run);
}

/** Writes one result into the friend's row, and pays for a win. */
function showResult(result) {
  const isWon = result.won === 'me',
    paid = isWon ? E.prize() : 0;
  endedRuns.set(
    result.id,
    isWon
      ? `Your ${raceTime(result.me)} won.${paid ? ` +${counted(paid, 'treat')}.` : ''}`
      : `Beat your run, ${raceTime(result.them)} to ${raceTime(result.me)}.`,
  );
  if (!paid) return;
  audio.play('win');
  feel('success');
}

let isTelling = false;
/** All results that wait, one after the other. The server says whether a result is told for the first time, and only then it counts. redraw: shows them in the list. What fails is told after the next look. */
export async function tellEndedRuns(redraw) {
  const list = duelState.friendList;
  if (isTelling || !list?.news?.length) return;
  isTelling = true;
  try {
    while (list.news.length) {
      const result = list.news[0],
        { new: isFirstTime } = await people.race('runtold', { race: result.race });
      list.news.shift();
      if (isFirstTime) showResult(result);
    }
  } catch {
    return;
  } finally {
    isTelling = false;
  }
  updateRunPoster();
  refreshHome();
  redraw();
}
