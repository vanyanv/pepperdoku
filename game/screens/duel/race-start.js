// The way into a race: the page "Ready?", and asking for it.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { openScreen } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { isOpen } from '../../parts/mode-pieces.js';
import { chosenBoard } from './board-choice.js';
import { duelState, friendRow } from './duel-state.js';
import { lookIn } from './look-schedule.js';
import { practice } from './practice-race.js';
import { beginRace } from './race.js';
import { serverRace } from './race-calls.js';
import { endedRuns } from './run-news.js';

/** A run that was left for this player comes first, a friend who is awake is raced live, and one who is asleep later. */
function usualWay(friend) {
  if (friend.theirs) return 'turn';
  return friend.awake ? '' : 'run';
}

/**
 * Opens "Ready?".
 * @param {object} friend a row of the list, or a Pepper to practice with
 * @param {'' | 'run' | 'turn'} [run] live, alone for a friend who is asleep, or against the run a friend has left
 */
export function showReady(friend, run = usualWay(friend)) {
  duelState.upNext = { them: friend, run };
  const waiting = run === 'turn' && friend.theirs;
  openScreen('versus', {
    stage: 'ready',
    them: friend,
    run,
    view: { n: waiting ? waiting.n : chosenBoard().n, tier: waiting?.tier, wins: [0, 0] },
  });
  lookIn(1500);
}

/** Nobody answered: the friend can still have their turn later, unless a run waits for them already. */
export function offerLaterRace(race) {
  const friend = friendRow(race.them.id) || race.friend || race.them;
  if (friend.mine) {
    toast(`${friend.name} didn’t hear Pepper. Try again later.`, 4500);
    openScreen('rivals');
  } else showReady({ ...friend, awake: true, noAnswer: true }, 'run');
}

/** Asking a friend ends "Not today", and the server says nothing about it. */
function noticeAwakeAgain(view) {
  const list = duelState.friendList;
  if (view.state !== 'asked' || view.practice || !list?.calm) return;
  list.calm = false;
  toast('You’re awake again. Your friends can ask you, too.', 4500);
}

/** The first question to the server, which opens the race. */
function openRace(calls, friend, { n, tier }, run) {
  if (run === 'turn') return calls.runtake({ race: friend.theirs.race });
  const body = { id: friend.id, n, tier };
  return run ? calls.runleave(body) : calls.raceask(body);
}

/** Asks for the race. board: { n: size, tier }, else the chosen one. */
export async function challenge(friend, board = E.S.duel, run = '') {
  if (duelState.isChallenging) return;
  duelState.isChallenging = true;
  endedRuns.delete(friend.id);
  const calls = friend.bot ? practice : serverRace;
  try {
    const view = await openRace(calls, friend, board, run);
    beginRace(calls, view, friend);
    noticeAwakeAgain(view);
  } catch (error) {
    // the server's own words: "Mochi is asleep right now." See raceask in site/server/duel/races.js
    const hasFallenAsleep = !run && !friend.bot && /asleep/.test(error.message);
    toast(hasFallenAsleep ? `${friend.name} just fell asleep.` : people.why(error), 4500);
    if (hasFallenAsleep) showReady({ ...friend, awake: false });
    else if (!isOpen('rivals')) openScreen('rivals');
  } finally {
    duelState.isChallenging = false;
  }
}
