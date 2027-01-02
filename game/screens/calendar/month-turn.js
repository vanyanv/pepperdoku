// Another month on the same screen. A day keeps its button and only says something else, blank squares come and go:
// made anew, thirty of them were 40 ms to style and to lay out on a slow phone.

const BEFORE_DAYS = 8; // children of .cal before the squares: the line with the arrows, and seven letters

/** The squares of a calendar: all, those with a day in them, and how many blank ones come first. */
function squaresOf(calendar) {
  const all = [...calendar.children].slice(BEFORE_DAYS),
    days = all.filter(e => e.textContent);
  return { all, days, blanks: all.indexOf(days[0]) };
}
/** A day that stays a button, or stays none, only takes over what is different. */
function becomes(square, next) {
  if (square.tagName !== next.tagName) return square.replaceWith(next);
  for (const name of ['class', 'data-day', 'aria-label']) {
    const value = next.getAttribute(name);
    if (value != null && value !== square.getAttribute(name)) square.setAttribute(name, value);
  }
}

/** Makes `calendar`, which is on the screen, show what `next` shows, which is not. */
export function turnMonth(calendar, next) {
  const old = squaresOf(calendar),
    now = squaresOf(next),
    both = Math.min(old.days.length, now.days.length);
  calendar.firstElementChild.replaceWith(next.firstElementChild); // the arrows
  old.all.slice(old.blanks + both).forEach(e => e.remove());
  old.all.slice(0, Math.max(0, old.blanks - now.blanks)).forEach(e => e.remove());
  old.days[0].before(...now.all.slice(0, Math.max(0, now.blanks - old.blanks)));
  for (let i = 0; i < both; i++) becomes(old.days[i], now.days[i]);
  calendar.append(...now.all.slice(now.blanks + both));
}
