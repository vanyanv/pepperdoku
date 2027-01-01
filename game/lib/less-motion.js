// Whether things should stand still.

let phone = null; // what the phone is set to. Asked for once, it keeps itself up to date

/** True when the phone asks for less motion, or the player does in Settings: then the page carries the class "calm". */
export function lessMotion() {
  phone ??= window.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };
  return phone.matches || document.documentElement.classList.contains('calm');
}
