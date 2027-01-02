// Questions that come over whatever is on the screen: a friend asks for a race, or has left a run. Never over another question.
import { STORAGE } from '../../config.js';
import { $ } from '../../lib/dom.js';
import { readJson, writeJson } from '../../lib/storage.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { feel } from '../../ui/touch-feel.js';
import { pepperInOutfit } from '../../parts/pepper-pictures.js';
import { toast } from '../../ui/toast.js';
import { isOpen, now } from '../../parts/mode-pieces.js';
import { duelState } from './duel-state.js';
import { boardInWords, outfitOf, timeToGo } from './duel-words.js';
import { sinceTouch, waitHere } from './look-schedule.js';
import { beginRace } from './race.js';
import { serverRace } from './race-calls.js';
import { showReady } from './race-start.js';

const RUNS_REMEMBERED = 30,
  FINGER_REST_MS = 1200, // a finger came down more recently: it is busy on the board
  TRY_AGAIN_MS = 400,
  ANSWER_IS_OLD_MS = 9000;

const isSheetOpen = () => !$('#sheet').hidden;

/** Puts the other Pepper on top of the question, and lets her be heard. */
function announce(friend) {
  $('#sheet .out').innerHTML = `<div class="duo">${pepperInOutfit(outfitOf(friend))}</div>`;
  audio.play('meow');
  feel('success');
}

/* ---------- a friend asks for a race ---------- */
let asker = ''; // the name of whoever asks

const stopAsking = () => {
  duelState.invitation = '';
  closeSheet();
};

function decline(race, forToday) {
  stopAsking();
  serverRace.raceanswer({ race, yes: false }).catch(() => {});
  if (!forToday) return;
  people.race('calm', { on: true }).then(
    () => toast('No 1v1s today. You can change that under 1v1.', 4000),
    () => {},
  );
}

async function accept(race) {
  stopAsking();
  try {
    beginRace(serverRace, await serverRace.raceanswer({ race, yes: true }));
  } catch (error) {
    toast(people.why(error), 4000);
  }
}

/** The friend has given up, or the time is over. */
function withdraw() {
  if (duelState.invitation && isSheetOpen() && $('#panel .duelask')) {
    closeSheet();
    toast(`${asker} has stopped asking.`);
  }
  duelState.invitation = '';
}

/** invitation: the race as the server sees it, or null when nobody asks. */
export function showInvitation(invitation) {
  if (!invitation) return withdraw();
  const { race, them, n: size, tier } = invitation;
  if (duelState.invitation === race || isSheetOpen() || (isOpen('play') && !waitHere())) return;
  if (isOpen('play') && sinceTouch() < FINGER_REST_MS) {
    clearTimeout(duelState.invitationTimer);
    duelState.invitationTimer = setTimeout(() => {
      if (!duelState.race && now() - duelState.answeredAt < ANSWER_IS_OLD_MS) showInvitation(invitation);
    }, TRY_AGAIN_MS);
    return;
  }
  duelState.invitation = race;
  asker = them.name;
  openSheet(
    `<h2 class="ask2 duelask">${escapeHtml(them.name)} wants a 1v1</h2>` +
      `<p>Best of three, ${boardInWords(size, tier)}. You keep your own board style.</p>` +
      sheetRow('n', 'Not now') +
      sheetRow('m', 'No 1v1s today') +
      sheetRow('y', 'Race', '', 'go'),
    { n: () => decline(race), m: () => decline(race, true), y: () => accept(race) },
    { ink: 'leaf', shut: () => decline(race) },
  );
  announce(them);
}

/* ---------- a friend has raced while this player looked asleep ---------- */
/** The runs that were offered on this device already. */
const offeredRuns = () => readJson(STORAGE.duelRuns) || [];

let racingFriend = ''; // the id of the friend who is on a board for us, told once

function tellWhoIsRacing(friends) {
  const friend = friends.find(friend => friend.racing);
  if (!friend) racingFriend = '';
  else if (racingFriend !== friend.id && !isOpen('play') && !isOpen('versus')) {
    racingFriend = friend.id;
    if (!isOpen('rivals')) toast(`${friend.name} is racing a board for you. You’re next.`, 5000);
  }
}

/** Offers a run that waits, once for each run, and never over a board. The list keeps it for later. */
export function offerRun({ friends }) {
  tellWhoIsRacing(friends);
  if (isOpen('play') || isOpen('versus') || !waitHere() || isSheetOpen()) return;
  const friend = friends.find(friend => friend.theirs && !offeredRuns().includes(friend.theirs.race));
  if (!friend) return;
  const { race, n: size, tier, left } = friend.theirs;
  // when it can't be kept the list has to do, instead of asking for ever
  if (!writeJson(STORAGE.duelRuns, [...offeredRuns(), race].slice(-RUNS_REMEMBERED))) return;
  openSheet(
    `<h2 class="ask2 runask">${escapeHtml(friend.name)} raced you</h2>` +
      `<p>One board, ${boardInWords(size, tier)}. Beat their time. ${timeToGo(left)}.</p>` +
      sheetRow('n', 'Later') +
      sheetRow('y', 'Race', '', 'go'),
    {
      n: closeSheet,
      y: () => {
        closeSheet();
        showReady(friend, 'turn');
      },
    },
    { ink: 'leaf' },
  );
  announce(friend);
}

/* ---------- somebody has said yes ---------- */
/** Tells about a new friend since the list of friends was read. Never over a board: then it waits. */
export function greetNewFriends({ friends }) {
  const known = people.known();
  if (!known || isOpen('play') || friends.length <= people.me().pals) return;
  const friend = friends.find(friend => known.sent.includes(friend.name));
  people.pals().then(
    () => {
      if (friend) toast(`You and ${friend.name} are friends now.`, 4500);
    },
    () => {},
  );
}
