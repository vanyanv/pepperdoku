// Night mode: every screen on dark ground, with a lit moon behind Pepper. The colors are in night.css, those of the boards in board-look.js, which hears of it from board-view.js.
// night.css is one @media rule that asks the phone, and other files may have one, too. With a pick of the player's own, that question is replaced by yes or no in all of them.

const ASKS = '(prefers-color-scheme:dark)',
  phone = matchMedia(ASKS),
  heard = [];
let pick = 'phone',
  on = false,
  rules = null;
const find = () => {
  const l = [];
  for (const s of document.styleSheets)
    try {
      for (const r of s.cssRules) if (r.media && /prefers-color-scheme/.test(r.media.mediaText)) l.push(r);
    } catch {}
  return l.length ? l : null;
};
/** Whether it is night in the game right now. */
export const night = () => on;
/** fn(on) whenever that changes, whether the player or the phone did it. */
export const onNight = fn => {
  heard.push(fn);
};
function settle(first) {
  const was = on;
  on = pick === 'phone' ? phone.matches : pick === 'on';
  rules ??= find();
  const ask = pick === 'phone' ? ASKS : on ? 'all' : 'not all';
  for (const r of rules || []) if (r.media.mediaText !== ask) r.media.mediaText = ask;
  document.documentElement.classList.toggle('night', on);
  if (was !== on && !first) heard.forEach(f => f(on));
}
/** What the player picked: 'on', 'off' or 'phone', like the phone. */
export function setNight(v, first) {
  pick = v === 'on' || v === 'off' ? v : 'phone';
  settle(first);
}
/** The switch on the pause sheet. Back to what the phone says means: like the phone again. */
export const flipped = () => (on === !phone.matches ? 'phone' : on ? 'off' : 'on');
phone.addEventListener?.('change', () => settle());
