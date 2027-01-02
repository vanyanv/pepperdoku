// A finger that goes sideways, and what it brings.
import { calm } from './display-mode.js';

const FAR = 50, // px that make it a swipe
  FLAT = 1.6; // as many times further sideways than up or down

/** onTurn(1) for the next one, onTurn(-1) for the one before. */
export function onSwipe(element, onTurn) {
  let x = 0,
    y = 0;
  element.addEventListener(
    'touchstart',
    ({ touches }) => {
      x = touches.length === 1 ? touches[0].clientX : NaN;
      y = touches[0].clientY;
    },
    { passive: true },
  );
  element.addEventListener(
    'touchend',
    ({ changedTouches: [touch] }) => {
      const across = touch.clientX - x,
        down = touch.clientY - y;
      if (Math.abs(across) > FAR && Math.abs(across) > FLAT * Math.abs(down)) onTurn(across < 0 ? 1 : -1);
    },
    { passive: true },
  );
}

/** What is new comes from the side it lies on. from: 1 the right, -1 the left, 0 from nowhere. */
export const glideIn = (element, from) => {
  if (element && from && !calm.matches)
    element.animate(
      [
        { transform: `translateX(${28 * from}px)`, opacity: 0.4 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 160, easing: 'cubic-bezier(.3,.7,.1,1)' },
    );
};
