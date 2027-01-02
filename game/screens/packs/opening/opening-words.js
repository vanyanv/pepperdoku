// What the opening says, its buttons, and the lights around the cards.
import { elements, page } from './opening-page.js';
import { glowOf } from './opening-packs.js';
import { opening, view } from './opening-state.js';

/** An animation, unless the player wants none. */
export const animate = (element, frames, how) => (page.isCalm ? null : element.animate(frames, how));

/** Two lines, and a third that is only read aloud. card: the title jumps in, in the color of this card. */
export function say(title, line = '', aloud = '', card = null) {
  const { words } = elements,
    [titleElement, lineElement, aloudElement] = words.children;
  titleElement.textContent = title;
  titleElement.style.color = card ? glowOf(card) : '';
  lineElement.textContent = line;
  aloudElement.textContent = aloud;
  words.className = card ? 'kind' : '';
  if (card)
    animate(
      titleElement,
      [
        { transform: 'scale(.6)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 340, easing: 'cubic-bezier(.2,1.6,.4,1)' },
    );
}

/** The buttons below: [name, what it does, whether it is the main one]. Whoever uses the keyboard stays on the first one. */
export function setButtons(...buttons) {
  const active = document.activeElement,
    hadFocus = !active || active === document.body || elements.buttons.contains(active);
  elements.buttons.replaceChildren(
    ...buttons.map(([name, onPress, isMain]) => {
      const button = document.createElement('button');
      button.textContent = name;
      button.onclick = onPress;
      if (isMain) button.className = 'go';
      return button;
    }),
  );
  if (hadFocus && page.isOpen)
    setTimeout(() => {
      if (page.isOpen) elements.buttons.firstChild?.focus({ preventScroll: true });
    });
}

/* Both are set where they are used: on the root they styled everything in here anew, in the middle of a card. */
/** The color of the lamp, the rays and the flash */
export function tintLights(color) {
  for (const element of [elements.lamp, elements.rays, elements.flash]) element.style.setProperty('--c', color);
}
/** The color of all eyes in the dark */
export function tintEyes(color) {
  for (const element of [elements.night, elements.nine]) element.style.setProperty('--iris', color);
}

export const flash = (strength = 0.9, ms = 420) =>
  animate(elements.flash, [{ opacity: strength }, { opacity: 0 }], {
    duration: ms,
    easing: 'cubic-bezier(.2,.6,.4,1)',
  });

/** The cards shake, by so many pixels at first. */
export function shake(strength) {
  if (!page.isCalm) opening.shaking = Math.max(opening.shaking || 0, strength);
}

/** Many of the pack's own shapes fly off. how: see burst in flying-shapes.js, and k: another shape than the pack's. */
export function burst(many, speed, how = {}, x = view.centerX, y = view.centerY) {
  const { shapes, colors } = opening.pack,
    isPaper = shapes[0] === 'solid';
  page.effects.burst(how.k || shapes, x, y, many, speed, {
    sz: 24,
    g: 300,
    life: 1.2,
    col: how.k ? undefined : colors,
    flip: isPaper ? 9 : 0,
    q: isPaper ? 0.6 : 1,
    ...how,
  });
}

/**
 * The paw that shows what a finger could do. It goes the way again and again: once every so many seconds, seen for a part of that,
 * and at the end of its way after moveFor. pointAt: gives the place for 0 to 1 of the way.
 */
export function showHint(since, { every, seenFor, moveFor }, pointAt) {
  const time = since % every;
  opening.hintStrength = Math.min(1, time * 6, (seenFor - time) * 5);
  if (time < seenFor) opening.hint = pointAt(time / moveFor);
}
