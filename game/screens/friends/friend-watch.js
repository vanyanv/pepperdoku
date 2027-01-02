// Looks now and then whether somebody wants to be friends or has said yes, and says so once. Never during a puzzle: then it waits.
import { counted } from '../../lib/numbers.js';
import { AWAKE_MS } from '../../rules/duel-timing.js';
import { news } from '../../state/account/friend-news.js';
import { E } from '../../state/game.js';
import { currentScreen } from '../../ui/current-screen.js';
import { sinceTouch } from '../../ui/last-touch.js';
import { settled } from '../../ui/settled.js';
import { isSheetOpen } from '../../ui/sheet.js';
import { onShow } from '../../ui/show-screen.js';
import { isToast, toast } from '../../ui/toast.js';

/** A board, what comes right after it, a race, and a pack that is being opened. */
const BUSY = new Set(['play', 'end', 'open', 'haul', 'versus', 'round', 'fallen']),
  TOLD_MS = 5000,
  /** How often it thinks of it. The server is asked far less, see LOOK_EVERY in state/account/friend-news.js. */
  THINK_EVERY_MS = 15000;

const isFree = () => !BUSY.has(currentScreen.id) && !document.hidden;
/** "Vic", or "Vic and 2 others": two long names don't fit a line. */
const whoIsIt = ([first, ...rest]) => (rest.length ? `${first} and ${counted(rest.length, 'other')}` : first);

let isTelling = false,
  said = '';
function say(words) {
  said = words;
  toast(words, TOLD_MS);
}
async function tell() {
  if (isTelling) return;
  isTelling = true;
  await settled();
  const { asks, yes } = news.untold();
  // whoever looks at the requests sees them there
  if (asks.length && currentScreen.id === 'asks') news.told('asks');
  else if (isFree() && !isSheetOpen() && (yes.length || asks.length)) {
    if (yes.length) say(`${whoIsIt(yes)} said yes. You’re friends now.`);
    else say(`${whoIsIt(asks)} ${asks.length === 1 ? 'wants' : 'want'} to be friends.`);
    news.told(yes.length ? 'yes' : 'asks');
    await new Promise(done => setTimeout(done, TOLD_MS));
  }
  isTelling = false;
}
const look = () => {
  if (isFree() && sinceTouch() < AWAKE_MS) news.look();
};

/** Starts it. Called once, by main.js. */
export function watch() {
  E.on('people', tell);
  onShow(id => {
    // it would lie on the tabs of the page that it speaks of, or on a board that was just begun
    if ((id === 'asks' || BUSY.has(id)) && said && isToast(said)) toast('');
    tell();
    look();
  });
  setInterval(() => {
    tell();
    look();
  }, THINK_EVERY_MS);
  tell();
}
