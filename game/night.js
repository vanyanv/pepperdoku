// Night mode: every screen on dark ground, with a lit moon behind Pepper. The colors are in night.css, those of the boards in sight.js, which hears of it from play.js.
// night.css is one @media rule that asks the phone. With a pick of the player's own, that question is replaced by yes or no.

const ASKS = '(prefers-color-scheme:dark)', phone = matchMedia(ASKS), heard = []; let pick = 'phone', on = false, rule = null;
const find = () => { for (const s of document.styleSheets) try { for (const r of s.cssRules) if (r.media && /prefers-color-scheme/.test(r.media.mediaText)) return r; } catch { } return null; };
/** Whether it is night in the game right now. */
export const night = () => on;
/** fn(on) whenever that changes, whether the player or the phone did it. */
export const onNight = fn => { heard.push(fn); };
function settle(first) {
  const was = on; on = pick === 'phone' ? phone.matches : pick === 'on'; rule ??= find(); const ask = pick === 'phone' ? ASKS : on ? 'all' : 'not all';
  if (rule && rule.media.mediaText !== ask) rule.media.mediaText = ask; document.documentElement.classList.toggle('night', on); if (was !== on && !first) heard.forEach(f => f(on));
}
/** What the player picked: 'on', 'off' or 'phone', like the phone. */
export function setNight(v, first) { pick = v === 'on' || v === 'off' ? v : 'phone'; settle(first); }
/** The switch on the pause sheet. Back to what the phone says means: like the phone again. */
export const flipped = () => on === !phone.matches ? 'phone' : on ? 'off' : 'on';
phone.addEventListener?.('change', () => settle());
