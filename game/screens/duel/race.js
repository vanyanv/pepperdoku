// A race while it is on. The server keeps it (site/server/duel/): this page asks about once a second how things stand, brings along what was guessed,
// and shows what comes back. The board itself is the play screen in mode 'v'. A race against Pepper (practice-race.js) looks the same from here.
import { $ } from '../../lib/dom.js';
import { COUNTDOWN_MS, INVITE_MS } from '../../rules/duel-timing.js';
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { audio } from '../../sound/game-sounds.js';
import { colorAround } from '../../ui/show-screen.js';
import { calm } from '../../ui/display-mode.js';
import { closeSheet } from '../../ui/sheet.js';
import { feel } from '../../ui/touch-feel.js';
import { fitText } from '../../ui/text-fit.js';
import { openScreen } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { duel } from '../../board/board-slots.js';
import { isOpen, now } from '../../parts/mode-pieces.js';
import { duelState } from './duel-state.js';
import { stopLooking } from './look-schedule.js';
import {
  cutOffWords,
  isCutOff,
  prepareLanes,
  sayRoundOver,
  showBubble,
  soundOf,
  updateLanes,
  updateWords,
} from './race-lanes.js';
import { leaveDuel } from './way-back.js';

const TICK_MS = 100,
  FIRST_BEAT_MS = 700,
  BETWEEN_BUBBLES_MS = 1200;
/** Milliseconds between two questions. */
const BEAT = { asking: 1500, failed: 1500, atOnce: 30, practice: 300, alone: 5000, live: 1000, least: 100 };
/** How long the board stays after a round, with its last words. */
const lastLook = () => (calm.matches ? 500 : 900);

let showResult = () => {};
/** Says what comes after a race: fn(race, view). Set once, by duel.js. */
export const onRaceEnd = fn => {
  showResult = fn;
};

let tellNoAnswer = () => {};
/** Says what comes when a friend didn't answer in time: fn(race). Set once, by duel.js. */
export const onNoAnswer = fn => {
  tellNoAnswer = fn;
};

/**
 * A race as this page knows it.
 * stage: asking (waiting for a yes), versus (face to face, with the countdown), race (on the board), over (a round has just ended), round (the score between two), next (in between).
 * view: the last answer. moves: my guesses, known: how many of them the server has.
 * startsAt: when this round starts, on this page's clock. reachedAt: when the last question that got an answer left, on the same clock.
 */
const newRace = (calls, view, friend) => ({
  calls,
  friend,
  id: view.race,
  them: view.them,
  run: view.solo || '', // 'run': alone, for a friend who is asleep. 'turn': against the run a friend has left
  isPractice: !!view.practice,
  view,
  stage: '',
  round: 0,
  moves: [],
  known: 0,
  startsAt: Infinity,
  hasBegun: false,
  needsTrail: false, // take my guesses from the server, whatever is known here
  boardLaidFor: 0, // the round whose board is laid out behind the countdown
  quietUntil: 0,
  toSay: '',
  spokeAt: 0,
  heardAt: view.says?.at || 0,
  isAsking: false,
  asksAgain: false,
  fails: 0,
  reachedAt: now(),
});

/* ---------- begin and end ---------- */
/** calls: who keeps the race, the server or practice-race.js. view: its first answer. friend: the row of the list it came from, if any. */
export function beginRace(calls, view, friend) {
  stopLooking();
  clearTimeout(duelState.invitationTimer);
  if (E.G && E.G.mode !== 'v') E.quit(); // the board they were on is kept
  duelState.invitation = '';
  if (duelState.race) clearInterval(duelState.race.ticker);
  const race = newRace(calls, view, friend);
  duelState.race = race;
  closeSheet();
  audio.unlock?.();
  race.ticker = setInterval(tick, TICK_MS);
  takeAnswer(view);
  race.nextBeat = setTimeout(askNow, FIRST_BEAT_MS);
}

/** The race is over for this page. Gives it back. */
function endRace() {
  const { race } = duelState;
  clearTimeout(race.nextBeat);
  clearTimeout(race.pauseTimer);
  clearInterval(race.ticker);
  duelState.race = null;
  return race;
}
/** The same while it was still on: the other one hears of it. */
export function giveUpRace() {
  if (!duelState.race) return;
  const race = endRace();
  race.calls.raceleave({ race: race.id }).catch(() => {});
}

/* ---------- asking how it stands ---------- */
/** What goes along with the question: guesses the server doesn't have, and a meow. */
function questionOf({ id, round, known, moves, toSay }) {
  const fresh = moves.slice(known);
  return {
    race: id,
    ...(fresh.length && { round, from: known, moves: fresh }),
    ...(toSay && { say: toSay }),
  };
}

/** False when the race is over with that. */
function takeFailure(race, error) {
  if (error.status === 400) {
    // the server saw it differently: its word counts
    race.moves.length = race.known;
    race.needsTrail = true;
  } else if (error.no) {
    endRace();
    E.quit();
    toast(people.why(error), 4500);
    openScreen('rivals');
    return false;
  } else race.fails++;
  updateWords();
  return true;
}

function waitAfter(race, askedAt) {
  if (race.asksAgain) return BEAT.atOnce;
  if (race.fails) return BEAT.failed;
  if (race.stage === 'asking') return BEAT.asking;
  const pace = race.isPractice ? BEAT.practice : race.run === 'run' ? BEAT.alone : BEAT.live;
  return Math.max(BEAT.least, pace - (now() - askedAt));
}

/** One question now, and the next one after a while. Never two at once: then it asks again right after this answer. */
export async function askNow() {
  const { race } = duelState;
  if (!race) return;
  clearTimeout(race.nextBeat);
  if (race.isAsking) {
    race.asksAgain = true;
    return;
  }
  race.isAsking = true;
  race.asksAgain = false;
  const said = race.toSay,
    askedAt = now();
  try {
    const view = await race.calls.race(questionOf(race));
    if (duelState.race !== race) return;
    if (race.toSay === said) race.toSay = '';
    race.fails = 0;
    race.reachedAt = askedAt;
    takeAnswer(view);
  } catch (error) {
    if (duelState.race !== race || !takeFailure(race, error)) return;
  } finally {
    race.isAsking = false;
  }
  if (duelState.race === race) race.nextBeat = setTimeout(askNow, waitAfter(race, askedAt));
}

/* ---------- what the answer means ---------- */
function takeAnswer(view) {
  const { race } = duelState;
  race.view = view;
  race.id = view.race;
  race.them = view.them;
  if (view.state === 'asked') waitForYes(race);
  else if (view.state === 'no') takeNo(view);
  else if (view.state === 'done') takeEnd(view);
  else takeRound(race);
}

function waitForYes(race) {
  race.stage = 'asking';
  if (!isOpen('versus') || !$('#versus.asking')) openScreen('versus', race);
  const seconds = Math.ceil(race.view.left / 1000),
    isCounting = seconds < INVITE_MS / 1000 - 1, // not in the first second, where it would flash
    text = `Waiting for ${race.them.name}.${isCounting ? ` ${seconds} seconds left.` : ''}`;
  sayFaceToFace(text);
}

/** Changes the words on the page with both of them. */
function sayFaceToFace(text) {
  const line = $('#versus .slab i');
  if (line && line.textContent !== text) line.textContent = text;
}

function takeNo({ why, them }) {
  const race = endRace();
  if (why === 'late') {
    tellNoAnswer(race);
    return;
  }
  toast(`${them.name} can’t race right now.`, 4500);
  openScreen('rivals');
}

function takeEnd(view) {
  const race = endRace();
  if (race.stage !== 'race') {
    showResult(race, view);
    return;
  }
  sayRoundOver(view);
  setTimeout(() => {
    if (!duelState.race) showResult(race, view);
  }, lastLook());
}

/** The race is on. */
function takeRound(race) {
  const { view } = race;
  if (view.round !== race.round || race.needsTrail) enterRound(race);
  race.known = view.have;
  race.startsAt = Math.min(race.startsAt, now() + view.left); // a quicker answer is a better match of the two clocks
  if (race.hasBegun) E.match(race.startsAt);
  if (view.says && view.says.at !== race.heardAt) {
    race.heardAt = view.says.at;
    showBubble('they', view.says.what);
    audio.play(soundOf(view.says.what));
  }
  tick();
  if (race.stage === 'race') {
    updateLanes();
    updateWords();
  }
}

/** A new round, or this page has just come (back) into it. */
function enterRound(race) {
  const { view, stage } = race,
    hasEndedOne = race.round && view.round !== race.round;
  race.round = view.round;
  race.moves = view.trail.map(([ms, square]) => [ms, square]);
  race.startsAt = Infinity;
  race.needsTrail = false;
  race.stage = 'next';
  race.hasBegun = false;
  if (hasEndedOne && stage === 'race') {
    race.stage = 'over';
    sayRoundOver(view);
    race.pauseTimer = setTimeout(() => {
      if (duelState.race === race) showScore();
    }, lastLook());
  } else if (hasEndedOne) showScore();
  else if (view.left > 0) faceEachOther();
}

/** The score between two rounds. */
function showScore() {
  const { race } = duelState;
  race.stage = 'round';
  if (E.G) E.quit();
  openScreen('round', race);
  colorAround('k');
  tick();
}

/* ---------- what the clock brings: the countdown and the start ---------- */
let countedTo = 0; // the last number of the countdown that was shown

/** What the board says it is, before it is laid out. */
function nameBoard({ run }) {
  duel.title = run ? (run === 'run' ? 'Your run' : '1v1') : '';
  $('#play').classList.toggle('solo', !!run);
}

/** The page with both of them, and the countdown. */
function faceEachOther() {
  const { race } = duelState;
  race.stage = 'versus';
  race.quietUntil = now() + 400;
  nameBoard(race);
  countedTo = 0;
  openScreen('versus', race);
  colorAround('k');
}

function tick() {
  const { race } = duelState;
  if (!race || race.stage === 'asking' || race.stage === 'over' || race.startsAt === Infinity) return;
  const left = race.startsAt - now();
  if (left <= 0) {
    if (race.stage !== 'race' && race.view.r) startRound(race);
    else if (!isCutOff(race)) return;
    else if (race.stage === 'race')
      updateWords(); // no answer comes that would count down
    else if (race.stage === 'versus') sayFaceToFace(cutOffWords(race)); // nor one that brings the board
    return;
  }
  if (left <= COUNTDOWN_MS && race.stage === 'round') faceEachOther();
  const seconds = Math.ceil(left / 1000);
  if (race.stage === 'round') countOnButton(race, seconds);
  if (race.stage !== 'versus') return;
  if (canLayBoard(race, left)) layBoard(race);
  if (seconds <= COUNTDOWN_MS / 1000 && countedTo !== seconds) showNumber(seconds);
}

function countOnButton(race, seconds) {
  const button = $('#round .acts .go'),
    text = `Round ${race.round} in ${seconds}`;
  if (button && button.textContent !== text) button.textContent = text;
}

/** The board is laid out between two numbers of the countdown, and not while the page still moves. */
const canLayBoard = (race, left) =>
  race.view.r &&
  race.boardLaidFor !== race.round &&
  now() > race.quietUntil &&
  left > 400 &&
  left < 4000 &&
  left % 1000 > 550 &&
  left % 1000 < 750;

function layBoard(race) {
  const { round, view } = race;
  race.boardLaidFor = round;
  duel.lay(
    { n: view.n, r: view.r },
    round,
    () => duelState.race === race && race.round === round && race.stage === 'versus',
    () => prepareLanes(race),
  );
}

function showNumber(seconds) {
  countedTo = seconds;
  const number = $('#versus .num');
  if (!number) return;
  number.style.visibility = 'visible';
  fitText(number, seconds);
  feel('light');
  audio.play('tap', { step: 12 - 3 * seconds });
  if (!calm.matches)
    number.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(.94)' }, { transform: 'none' }], {
      duration: 200,
      easing: 'ease-out',
    });
}

function startRound(race) {
  const { n, r, tier, trail } = race.view;
  race.stage = 'race';
  race.hasBegun = true;
  nameBoard(race);
  if (!E.race({ n, r, tier, round: race.round, zero: race.startsAt, trail })) {
    giveUpRace();
    leaveDuel();
    return;
  }
  updateLanes();
  updateWords();
  audio.play('star', { step: 1 });
  feel('success');
}

/* ---------- what the player does ---------- */
/** A meow or a hiss, for the other one to hear. Not too many, and not to somebody who is asleep. */
export function callOut(what) {
  const { race } = duelState;
  if (!race || race.run || now() - race.spokeAt < BETWEEN_BUBBLES_MS) return;
  race.spokeAt = now();
  race.toSay = what;
  showBubble('me', what);
  audio.play(soundOf(what));
  feel('light');
  askNow();
}

E.on('guess', ([ms, square]) => {
  const { race } = duelState;
  if (race?.stage !== 'race') return;
  race.moves.push([Math.max(ms, race.moves.at(-1)?.[0] ?? 0), square]);
  updateLanes();
  updateWords();
  askNow();
});
E.on('raced', () => {
  updateWords();
  askNow();
});
// the save was replaced by another tab: the board comes back from what the server knows
E.on('adopt', () => {
  if (duelState.race?.stage === 'race') duelState.race.needsTrail = true;
});
