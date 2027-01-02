// The lookout: asks the server again and again who is awake, and passes on what has changed. It runs on every screen, from shortly after the start.
import { $ } from '../../lib/dom.js';
import { escapeHtml } from '../../lib/text.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { onShow } from '../../ui/show-screen.js';
import { news } from '../../state/account/friend-news.js';
import { refreshHome } from '../../ui/home-slot.js';
import { toast } from '../../ui/toast.js';
import { isOpen, now } from '../../parts/mode-pieces.js';
import { duelState, friendRow } from './duel-state.js';
import { isFree } from './duel-words.js';
import { offerRun, showInvitation } from './invitations.js';
import { hasOwnPace, lookIn, mayLook, nextWait, setLook, stopLooking } from './look-schedule.js';
import { askNow, beginRace } from './race.js';
import { serverRace } from './race-calls.js';
import { showReady } from './race-start.js';
import { refreshRivals, showNote } from './rivals-screen.js';
import { updateRunPoster } from './run-news.js';

const AFTER_A_MOVE_MS = 1500; // a screen that has just opened is left in peace for so long

/** What home, the modes and the player's page show about 1v1 is read from the account: people.races, people.awake and people.run. */
function shareNews(list) {
  people.races = { of: E.S.acct.email, list: list.friends };
  E.emit('races');
  const before = people.awake;
  people.awake = list.friends.find(isFree)?.name || '';
  const hasNewRun = updateRunPoster();
  if (hasNewRun || before !== people.awake) refreshHome();
}

/** The page "Ready?" is about a friend who was asleep, and is awake now: then they race live. Not one who was awake all along and didn't answer. */
function noticeWakeUp() {
  const { upNext, isChallenging } = duelState;
  if (!isOpen('versus') || upNext?.run !== 'run' || upNext.them.noAnswer || !$('#sheet').hidden || isChallenging)
    return;
  const friend = friendRow(upNext.them.id);
  if (!friend || !isFree(friend)) return;
  toast(`${friend.name} just woke up.`, 3500);
  showReady(friend);
}

/** Asks once. True when there is a race now, and nothing more to look for. */
async function lookOnce() {
  const list = await people.race('rivals');
  if (duelState.race) return true;
  duelState.friendList = list;
  duelState.answeredAt = now();
  shareNews(list);
  if (list.on) {
    beginRace(serverRace, await serverRace.race({ race: list.on }));
    return true;
  }
  if (isOpen('rivals')) refreshRivals();
  noticeWakeUp();
  news.hear({ asks: list.asks, pals: list.friends.length }).catch(() => {});
  showInvitation(list.ask);
  if (!list.ask) offerRun(list);
  return false;
}

async function look() {
  stopLooking();
  if (mayLook())
    try {
      if (await lookOnce()) return;
    } catch (error) {
      if (isOpen('rivals') && !duelState.friendList)
        showNote(
          error.told ? escapeHtml(error.message) : 'Your friends need a connection. Pepper is here for practice.',
        );
    }
  lookIn(nextWait());
}

/** Starts it. Called once, by main.js. */
export function watch() {
  setLook(look);
  look();
  onShow(id => {
    if ((hasOwnPace(id) || /^(home|table|who|play)$/.test(id)) && !duelState.race)
      lookIn(id === 'rivals' ? 0 : AFTER_A_MOVE_MS);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (duelState.race) askNow();
    else look();
  });
}
