// Somebody opened a friend's link: Pepper asks whether the two want to be friends.
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { fail, met, wears } from '../profile/profile.js';
import { isSignedIn, join } from '../../parts/join.js';
import { $, closeSheet, cur, feel, home, onShow, pep, row, sheet, toast } from '../../ui/screens.js';

const FRIENDS_POSTER = 5; // on the home screen

/* ---------- a board or a pack that was started while the answer was on its way comes first ---------- */
const waiting = [],
  isPlaying = () => cur.id === 'play' || cur.id === 'open',
  untilNotPlaying = () => (isPlaying() ? new Promise(done => waiting.push(done)) : null);
onShow(() => {
  if (!isPlaying()) waiting.splice(0).forEach(done => done());
});

async function accept() {
  closeSheet();
  home(FRIENDS_POSTER);
  try {
    met(await people.accept());
  } catch (error) {
    fail(error);
  }
}
// for somebody who signs up for it and then opens the free packs first: see joinGoal() in join.js
accept.quiet = () => people.accept().then(met, fail);

function askAbout(friend) {
  const name = escapeHtml(friend.name),
    isReady = isSignedIn();
  feel('success', 1);
  sheet(
    `<h2 class="ask2">Be friends with ${name}?</h2><p>Pepper asks ${name} first. After a yes, you two share a table and see how the other one is doing.</p>${row('n', 'No thanks')}${row('y', isReady ? 'Ask to be friends' : 'Sign up and ask', '', 'go')}`,
    {
      n: () => {
        people.decline();
        closeSheet();
      },
      y: () => (isReady ? accept() : join(accept, () => home())),
    },
    { ink: 'cobalt', shut: () => people.decline() },
  );
  $('#sheet .out').innerHTML = `<div class="duo">${pep(wears(friend))}</div>`;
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
