// What loads when the player first touches Menu: the menu itself and every screen that is one tap behind it. They come as one file, so the second tap never waits.
// Each of them is a folder of its own. This file only gathers them; main.js and the home screen ask for it as `menus`.
import './settings/settings.js';
import './settings/privacy.js';
import './settings/hidden-players-page.js';
import './levels/levels.js';
import './levels/level-pictures.js';
import './calendar/calendar-screen.js';
import './endless/endless.js';

export { menu } from './menu/menu-sheet.js';
