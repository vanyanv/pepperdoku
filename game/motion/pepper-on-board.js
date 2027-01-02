// What the Pepper beside the board does about the game: she looks at every move, and jumps or ducks with her whole body.
import { E } from '../state/game.js';
import { currentScreen } from '../ui/current-screen.js';
import { middleOf } from './board-now.js';
import { rig } from './living-pepper.js';
import { isLatest, restart } from './springs.js';

let seen = -1;
/** She looks at this square, in the next picture: asking where she is in the middle of a move makes the browser lay it out twice. */
export function lookAtSquare(square) {
  if (seen < 0)
    requestAnimationFrame(() => {
      const isThere = E.G && currentScreen.id === 'play' && seen < E.G.st.length,
        middle = isThere ? middleOf(seen) : null;
      seen = -1;
      if (middle) rig.look(middle.x, middle.y, 1600);
    });
  seen = square;
}

/** Something she does with her whole body, around a point low in it. */
export function moveHerBody(frames, duration, origin = '50% 80%') {
  const element = rig.host;
  if (!element || currentScreen.id !== 'play') return;
  element.style.transformOrigin = origin;
  const animation = restart(element, frames, duration, 'ease-in-out');
  animation.onfinish = animation.oncancel = () => {
    if (isLatest(element, animation) && element.style.transformOrigin === origin) element.style.transformOrigin = '';
  };
}
