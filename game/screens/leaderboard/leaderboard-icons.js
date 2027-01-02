// The small drawings of the leaderboard.

/** Pepper's eyes, for Hardcore. */
export const EYES =
  '<svg class="watch" viewBox="0 0 34 34" aria-hidden="true"><path fill="#0f0d0e" d="M3 32V12L5 1l8 7h8l8-7 2 11v20z"/><path fill="#dcec3a" d="M11 12a4.4 5 0 1 0 .01 0zM23 12a4.4 5 0 1 0 .01 0z"/><path d="M11 13v8M23 13v8" stroke="#0f0d0e" stroke-width="2.8"/></svg>';
/** A clock, for the daily. */
export const CLOCK =
  '<svg class="watch" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="22" r="15" fill="#ffbe14" stroke="#0f0d0e" stroke-width="4"/><path d="M20 13v10h7M14 3h12" fill="none" stroke="#0f0d0e" stroke-width="4"/></svg>';
/** Points. */
export const PLUS = '<i class="plus">+40</i>';
/** An arrow to the right: there is more behind it. */
export const ARROW =
  '<svg class="next" viewBox="0 0 12 18" aria-hidden="true"><path d="M2 2l7 7-7 7" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
/** A gold paw for a perfect board, and a pale one for any other. look: 'big' */
export const pawOf = (isPerfect, look = '') => `<i class="gpaw ${isPerfect ? '' : 'no'} ${look}"></i>`;
