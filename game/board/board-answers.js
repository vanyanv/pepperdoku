// How the board answers a touch, apart from the squares themselves: a frame around what a reason is about, the tag that says what a mistake cost,
// the squares Undo changed, and a shiver where nothing can happen.
// Nothing in here measures anything. Each answer is one drawing over the board, so it costs one paint and no layout around it.
import { calm } from '../ui/display-mode.js';
import { HEART } from '../ui/icons.js';
import { beside } from './cost-tag.js';

export { beside }; // TEMPORARY: tests/browser/answers.cjs looks for it here

/** The outline of some squares on a board of n by n, in squares: every edge that has none of them on the other side. */
export function outline(n, list) {
  const s = new Set(list);
  let d = '';
  for (const i of s) {
    const x = i % n,
      y = (i / n) | 0;
    if (!s.has(i - n)) d += `M${x} ${y}h1`;
    if (!s.has(i + n)) d += `M${x} ${y + 1}h1`;
    if (!x || !s.has(i - 1)) d += `M${x} ${y}v1`;
    if (x === n - 1 || !s.has(i + 1)) d += `M${x + 1} ${y}v1`;
  }
  return d;
}
/** A small frame in each of these squares. */
const boxes = (n, list) => list.map(i => `M${(i % n) + 0.07} ${((i / n) | 0) + 0.07}h.86v.86h-.86z`).join('');

/** The answers of one board. */
export function answers(board) {
  board.insertAdjacentHTML(
    'beforeend',
    '<svg id="mark" aria-hidden="true"><path class="u"/><path class="o"/></svg><div id="cost" aria-hidden="true"><b></b></div>',
  );
  const mark = board.querySelector('#mark'),
    cost = board.querySelector('#cost'),
    tag = cost.firstChild;
  let t = 0,
    on = false;
  const draw = (n, d, cls) => {
    clearTimeout(t);
    on = true;
    mark.setAttribute('viewBox', `0 0 ${n} ${n}`);
    for (const p of mark.children) p.setAttribute('d', d);
    mark.setAttribute('class', cls);
  };
  const clear = () => {
    if (!on) return;
    on = false;
    clearTimeout(t);
    mark.setAttribute('class', '');
    cost.className = '';
  };
  return {
    clear,
    /** Around a whole row, column or color. */
    frame: (n, list) => draw(n, outline(n, list), 'on'),
    /** White frames for a moment. They fade by themselves, but not while one undo follows the other: every motion that starts or ends takes a few pictures of the page's own. */
    undone(n, list) {
      clear();
      draw(n, boxes(n, list), 'on back');
      t = setTimeout(
        calm.matches
          ? clear
          : () => {
              mark.setAttribute('class', 'on back fade');
              t = setTimeout(clear, 230);
            },
        calm.matches ? 900 : 190,
      );
    },
    /** Near square i, where it covers nothing the reason is about: see beside(). B: how wide the board is. */
    cost(n, i, text, heart, off = [], soft = [], B = 360) {
      on = true;
      const cut = text.indexOf(' '),
        a = text.slice(0, cut),
        b = text.slice(cut + 1),
        at = beside(n, i, [a, b], heart, off, soft, B);
      tag.style.cssText = `font-size:${at.size}px;transform:translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
      tag.className = at.two ? (at.thin ? 'two thin' : 'two') : '';
      tag.innerHTML = `<span>${a} </span><span>${b}${heart ? HEART : ''}</span>`;
      cost.className = 'on';
    },
  };
}
/** Nothing can happen here: a short no, on the spot. */
export const shiver = e => {
  if (e && !calm.matches)
    e.animate(
      [0, -3, 3, -3, 0].map(x => ({ transform: `translateX(${x}px)` })),
      { duration: 220, easing: 'ease-out' },
    );
};
