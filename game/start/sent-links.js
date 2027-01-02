// A link somebody sent. #friend=code stays in the address until it is answered, see friends.js. #see= is a card or a board, see shared-link.js.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { FRIEND_CODE_LENGTH } from '../rules/limits.js';
import { currentScreen } from '../ui/current-screen.js';
import { loadForPlayer } from '../ui/screen-loader.js';
import { onShow } from '../ui/show-screen.js';
import { toast } from '../ui/toast.js';
import { claimHistory, markHistory } from './back-button.js';

const FRIEND_LINK = new RegExp(`^#friend=[a-z\\d]{${FRIEND_CODE_LENGTH}}$`, 'i');
const SHARED_LINK = /^#see=([\w.-]{2,40})$/;
/** Screens of a board or a pack: a link never comes in between. */
const NOT_NOW = /^(play|open|end|haul|gift|versus|round|fallen)$/;

let shared = ''; // what #see= named and nobody has looked at yet
let isWaiting = false; // does a link wait until the player is somewhere else?

const isPlaying = () => NOT_NOW.test(currentScreen.id);

/** Is there a link that openLink() would answer? */
export const hasLink = () => !!shared || people.linked();

/** Takes a link out of the address. */
export function readLink() {
  // a friend's link by its looks: people.linked() is already false while the friend is being looked up
  if (location.hash && !FRIEND_LINK.test(location.hash)) {
    shared = SHARED_LINK.exec(location.hash)?.[1] || '';
    claimHistory(location.pathname + location.search);
  }
  claimHistory();
}

async function answerFriend() {
  const friends = await loadForPlayer('social');
  return !!friends && !!(await friends.arrive());
}

async function openShared() {
  const name = shared;
  shared = '';
  const screen = name && (await loadForPlayer('shared'));
  if (screen && isPlaying()) {
    // a board began while it was loading
    shared = name;
    isWaiting = true;
    return true;
  }
  return !!screen && screen.open(name);
}

/** Opens what the link is about: the friend first, then what was shared. Resolves to whether there was anything. */
export const openLink = async () => (people.linked() && (await answerFriend().catch(() => false))) || openShared();

function openLinkOrWait() {
  if (!isPlaying()) {
    openLink();
    return;
  }
  isWaiting = true;
  toast('Your link opens when you’re done here.');
}

/** Links that come while the game is already open. */
export function followLinks() {
  E.on('invite', openLinkOrWait);
  addEventListener('hashchange', () => {
    readLink();
    markHistory();
    if (shared) openLinkOrWait();
  });
  onShow(() => {
    if (!isWaiting || isPlaying()) return;
    isWaiting = false;
    openLink();
  });
}
