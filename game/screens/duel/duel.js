// 1v1, and the one file of it that others load. It puts the parts together:
//   lookout.js          asks who is awake, on every screen      look-schedule.js   how often
//   invitations.js      questions that come over any screen     run-news.js        how a run that was left has ended
//   rivals-screen.js    the list of who can be raced            rivals-sheets.js   what is behind "More"
//   race-start.js       "Ready?" and asking for a race          board-choice.js    which board, board-pictures.js how it looks
//   race.js             the race while it is on                 practice-race.js   the same against Pepper, on this device
//   race-screens.js     face to face, and the score             race-lanes.js      what stands around the board
//   race-result.js      how it ended                            duel-state.js      what these files share
// A friend who is asleep is raced in two halves: 'run' is the first one, alone, and 'turn' is the friend's, against that run.
import { duel } from '../../board/board-slots.js';
import { callOut, onNoAnswer, onRaceEnd } from './race.js';
import { updateWords } from './race-lanes.js';
import { showRaceResult } from './race-result.js';
import { askToLeave } from './race-screens.js';
import { offerLaterRace } from './race-start.js';
import './rivals-screen.js';

export { watch } from './lookout.js';

// what the board's screen asks for while a race is on
duel.word = updateWords;
duel.say = callOut;
duel.leave = askToLeave;
onRaceEnd(showRaceResult);
onNoAnswer(offerLaterRace);
