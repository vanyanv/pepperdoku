// Somebody opened a friend's link: Pepper asks whether the two want to be friends.
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { sayError } from '../../ui/press-button.js';
import { sayFriends, wornBy } from '../../parts/open-player.js';
import { $ } from '../../lib/dom.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { goHome } from '../../ui/open-screen.js';
import { onShow } from '../../ui/show-screen.js';
import { pepperInOutfit } from '../../parts/pepper-pictures.js';
import { toast } from '../../ui/toast.js';
import { join } from '../../parts/join.js';

const FRIENDS_POSTER = 5; // on the home screen

/* ---------- a board or a pack that was started while the answer was on its way comes first ---------- */
const waiting = [],
  isPlaying = () => currentScreen.id === 'play' || currentScreen.id === 'open',
  untilNotPlaying = () => (isPlaying() ? new Promise(done => waiting.push(done)) : null);
onShow(() => {
  if (!isPlaying()) waiting.splice(0).forEach(done => done());
});

async function accept() {
  closeSheet();
  goHome(FRIENDS_POSTER);
  try {
    sayFriends(await people.accept());
  } catch (error) {
    sayError(error);
  }
}
// for somebody who signs up for it and then opens the free packs first: see joinGoal() in join.js
accept.quiet = () => people.accept().then(sayFriends, sayError);

function askAbout(friend) {
  const name = escapeHtml(friend.name),
    isReady = isSignedIn();
  feel('success', 1);
  openSheet(
    `<h2 class="ask2">Be friends with ${name}?</h2><p>Pepper asks ${name} first. After a yes, you two share a table and see how the other one is doing.</p>${sheetRow('n', 'No thanks')}${sheetRow('y', isReady ? 'Ask to be friends' : 'Sign up and ask', '', 'go')}`,
    {
      n: () => {
        people.decline();
        closeSheet();
      },
      y: () => (isReady ? accept() : join(accept, () => goHome())),
    },
    { ink: 'cobalt', shut: () => people.decline() },
  );
  $('#sheet .out').innerHTML = `<div class="duo">${pepperInOutfit(wornBy(friend))}</div>`;
}

/** Looks whose link was opened. True when Pepper has something to ask about it. Everything stays in the link until it is answered, also through a reload. */
export async function arrive() {
  let friend;
  try {
    friend = await people.invited();
  } catch (error) {
    toast(people.why(error), 5000);
    return false;
  }
  if (!friend) return false;
  await untilNotPlaying();
  if (friend.me) {
    toast('That’s your own link. Send it to a friend.', 4500);
    return false;
  }
  if (friend.friends) {
    toast(`You and ${friend.name} are friends already.`, 4000);
    return false;
  }
  askAbout(friend);
  return true;
}
