// The small drawings that screens share, as HTML. A drawing that only one screen has stays with that screen.
// Where a caller needs a class on one, it puts it in itself: HEART.replace('<svg', '<svg class="gone"').

/** The cross of a button that closes. */
export const CLOSE =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 4l24 24M28 4L4 28" stroke="currentColor" stroke-width="7"/></svg>';
/** A heart: lives, and friends. */
export const HEART =
  '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>';
/** A fish, the money of the game. */
export const FISH =
  '<svg class="fish" viewBox="0 0 30 22" aria-hidden="true"><path fill="#ffbe14" stroke="#0f0d0e" stroke-width="2.5" d="M2 11L10 3h9l5 5 5-5v16l-5-5-5 5h-9z"/><path fill="#0f0d0e" d="M8 8h4v4H8z"/></svg>';
/** Pepper's paw: in front of the lines of a list, on the calendar. */
export const PAW =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#0f0d0e" d="M5 12l3-3h4l3 3v4l-2 2-3-1-3 1-2-2zM1 7l2-2 2 2v3L3 11 1 9zM5 3l2-2 2 2v3L7 7 5 6zM11 3l2-2 2 2v3l-2 1-2-1zM15 7l2-2 2 2v2l-2 2-2-1z"/></svg>';
/** The arrow to another page. way: -1 points left, 1 right. */
export const pageArrow = way =>
  `<svg viewBox="0 0 20 32" aria-hidden="true"><path d="${way < 0 ? 'M16 4L5 16l11 12' : 'M4 4l11 12L4 28'}" fill="none" stroke="currentColor" stroke-width="6"/></svg>`;

/** The seven naps of the daily, `found` of them in color. */
export const sevenNaps = found =>
  `<span class="seven" role="img" aria-label="${found} of 7 naps found">${Array.from({ length: 7 }, (_, i) => `<i class="${i < found ? 'on' : ''}">${PAW}</i>`).join('')}</span>`;
