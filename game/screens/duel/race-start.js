// The way into a race: the page "Ready?", and asking for it.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { openScreen } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { isOpen } from '../../parts/mode-pieces.js';
import { chosenBoard } from './board-choice.js';
import { duelState } from './duel-state.js';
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
    beginRace(calls, await openRace(calls, friend, board, run), friend);
  } catch (error) {
    toast(people.why(error), 4500);
    // the server's own words: "Mochi is asleep right now." See raceask in site/server/duel/races.js
    const hasFallenAsleep = !run && !friend.bot && /asleep/.test(error.message);
    if (hasFallenAsleep) showReady({ ...friend, awake: false });
    else if (!isOpen('rivals')) openScreen('rivals');
  } finally {
    duelState.isChallenging = false;
  }
}
