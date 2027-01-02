// Somebody who comes with a link and has never played. The first lesson comes before everything else.
import { E } from '../../state/game.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { loadModule, loadForPlayer } from '../../ui/screen-loader.js';

/** Nobody has found Pepper on this device even once. */
export const isNewcomer = () => !E.S.lvl && !E.S.naps && !Object.keys(E.S.daily).length;

/** The first level, started the way the hello does. The hello counts as read, or the letter would come after it. */
async function playFirstLevel() {
  const welcome = await loadForPlayer('tour');
  if (!welcome) return;
  (await loadModule('news')).readAll();
  welcome.start();
}
/** The one button they get. */
export const firstLevelButton = () => ['Play', playFirstLevel, 'go'];

/** The way out of a shared link. Somebody new hasn't been greeted yet. */
export function leaveLink() {
  if (!isNewcomer()) {
    goHome();
    return;
  }
  loadModule('news').then(
    news => {
      news.readAll();
      openScreen('hello');
    },
    () => goHome(),
  );
}
