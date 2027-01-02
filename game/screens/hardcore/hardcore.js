// Hardcore: how far does one life go? The one file of it that others load. It puts the parts together:
//   start-screen.js     the page before a run                 cleared-screen.js   between two boards
//   fallen-screen.js    how it ended                          hardcore-words.js   runs in words, and what is shared
//   hardcore-run.js     the run while it is on, and its guesses on their way to whoever deals: the server,
//   guest-dealer.js     or this device for whoever has no account
import { POSTER } from '../../data/numbered-places.js';
import { E } from '../../state/game.js';
import { goHome } from '../../ui/open-screen.js';
import { risk } from '../../board/board-slots.js';
import { showCleared } from './cleared-screen.js';
import { showFallen } from './fallen-screen.js';
import { forgetBoard, forgetStanding, isOpeningBoard, leaveBoard } from './hardcore-run.js';

// what the board's screen calls while a run is on
risk.safe = showCleared;
risk.fallen = showFallen;
risk.leave = () => {
  leaveBoard();
  goHome(POSTER.modes);
};
E.on('adopt', () => {
  forgetBoard();
  forgetStanding();
});
E.on('quit', () => {
  if (!isOpeningBoard()) forgetBoard();
});
