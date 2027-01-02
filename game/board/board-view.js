// The door to the play screen, fetched the first time a board is opened (see ui/screens.js). Everything is in board/ and screens/play/.
// TEMPORARY: it lies in board/ but brings in a screen. When the screen loader fetches screens/play/play-screen.js itself, and 1v1, Hardcore and Settings
// import from the files below, this file can go.
import '../screens/play/play-screen.js';

export { earned, offer, signed } from './after-board.js';
export { duel, risk } from './board-slots.js';
export { how } from './how-to-play-sheet.js';
export { prelay } from './layout-ahead.js';
export { styles } from './style-sheet.js';
