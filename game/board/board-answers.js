// How the board answers a touch, apart from the squares themselves: a frame around what a reason is about, the tag that says what a mistake cost,
// the squares Undo changed, a shiver where nothing can happen, and the last board beside Pepper when no life is left.
// Nothing in here measures anything. Each answer is one drawing over the board, so it costs one paint and no layout around it.
import { calm, headOf, HEART, large, some, textWide } from '../ui/screens.js';
import { choosePrints, patchesOf, printed, sewn, tints } from './board-look.js';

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
const boxes = (n, list) => list.map(i => `M${(i % n) + 0.07} ${((i / n) | 0) + 0.07}h.86v.86h-.86z`).join('');

const PAD = 30,
  EDGE = 7; // PAD: what the tag has around its words, across. EDGE: how far a frame reaches over its squares
/** Where the tag goes: the place nearest to square i that lies on the board and covers neither that square nor `off` (what is framed), and if it can be, not `soft` either. In one line, or in two where that is nearer or the only way; beside a frame in the middle of the smallest phone its letters are narrow, too. Nothing is measured: how wide the words are is known.
    The places tried are the ones along the lines of the board. { x, y, size, two, over }, over: how much of `off` it had to cover after all. */
export function beside(n, i, [a, b], heart, off, soft, B) {
  const u = B / n,
    sq = k => [(k % n) * u, ((k / n) | 0) * u, ((k % n) + 1) * u, (((k / n) | 0) + 1) * u],
    me = sq(i),
    full = Math.min(large(17), 24, B * 0.065),
    hard = off.map(sq),
    rest = soft.filter(k => !off.includes(k)).map(sq),
    over = (l, x, y, w, h, m) =>
      l.reduce(
        (s, r) =>
          s +
          Math.max(0, Math.min(x + w, r[2] + m) - Math.max(x, r[0] - m)) *
            Math.max(0, Math.min(y + h, r[3] + m) - Math.max(y, r[1] - m)),
        0,
      );
  let best = null;
  for (const [two, size, st = 84] of [
    [0, full],
    [1, full],
    [1, Math.min(full, 15)],
    [1, Math.min(full, 15), 58],
  ]) {
    const mark = heart ? size * 1.15 + 7 : 0,
      w =
        PAD -
        (st < 84 ? 10 : 0) +
        (two
          ? Math.max(textWide(a, st), textWide(b, st) + mark / size)
          : textWide(a, 84) + textWide(b, 84) + 0.27 + mark / size) *
          size,
      h = 26 + (two ? size * 2 + 4 : size),
      W = B - w,
      H = B - h,
      xs = [0, W],
      ys = [0, H];
    if (W < 0) continue;
    for (let k = 0; k <= n; k++)
      for (const m of [0, EDGE]) {
        xs.push(k * u + m, k * u - w - m);
        ys.push(k * u + m, k * u - h - m);
      }
    for (const y of ys)
      if (y >= 0 && y <= H)
        for (const x of xs)
          if (x >= 0 && x <= W) {
            const dx = Math.max(0, x - me[2], me[0] - x - w),
              dy = Math.max(0, y - me[3], me[1] - y - h),
              v = over(hard, x, y, w, h, EDGE),
              s =
                v * 1e4 +
                over([me], x, y, w, h, 0) * 1e3 +
                (over(rest, x, y, w, h, 0) ? u * 3 : 0) +
                Math.hypot(dx, dy) +
                (two ? u * 0.8 : 0) +
                (y < me[1] ? u * 0.1 : 0) +
                Math.abs(x - me[0]) * 0.05;
            if (!best || s < best.s) best = { s, x, y, size, two, thin: st < 84, over: v };
          }
    if (two && best && !best.over) break;
  }
  return best;
}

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

/** What one step back changes, in words. ev: [square, what it was before], st: the board as it is now. */
export function tookBack(ev, st) {
  const is = v => ev.every(([i]) => st[i] === v),
    was = v => ev.every(e => e[1] === v),
    k = ev.length;
  return ev.some(([i]) => st[i] === 2)
    ? 'Took back Pepper.'
    : is(1)
      ? `Took back ${some(k, 'cross', 'crosses')}.`
      : is(4)
        ? `Took back ${some(k, 'paw print')}.`
        : is(0) && was(1)
          ? `Put back ${some(k, 'cross', 'crosses')}.`
          : is(0) && was(4)
            ? `Put back ${some(k, 'paw print')}.`
            : `Took back ${some(k, 'square')}.`;
}

const PAW =
  'M20 34c-6 0-9-3-9-6 0-4 5-9 9-9s9 5 9 9c0 3-3 6-9 6zM8 23c-3 0-5-3-5-6s2-5 4-5 5 3 5 6-2 5-4 5zM32 23c-2 0-4-2-4-5s3-6 5-6 4 2 4 5-2 6-5 6zM15 16c-3 0-4-3-4-6s2-6 4-6 4 3 4 6-1 6-4 6zM25 16c-3 0-4-3-4-6s2-6 4-6 4 3 4 6-1 6-4 6z';
/** The board as it was when the last life went, small, with the guess that took it and why. g: { n, r, st, bad, last, why }. last is -1 when the page was loaded since, and then nobody knows which it was. */
export function lastBoard({ n, r, st, bad, last, why }, look, prints) {
  const S = 40,
    N = n * S,
    patch = patchesOf(r),
    names = choosePrints(n, patch, look),
    pic = printed(n, patch, look, names, prints),
    full = why?.rule === 'full',
    keep = new Set(why?.text ? [...why.cells, last] : []),
    soft = sewn(look);
  let below = '',
    above = '',
    top = '',
    mine = '';
  const X = (x, y, a, b) =>
    `<path d="M${x + 12} ${y + 12}l16 16m0-16l-16 16" stroke="${a}" stroke-width="10" stroke-linecap="round"/><path d="M${x + 12} ${y + 12}l16 16m0-16l-16 16" stroke="${b}" stroke-width="5.5" stroke-linecap="round"/>`;
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * S,
      y = ((i / n) | 0) * S,
      k = tints(look, names[patch[i]][0]),
      here = `x="${x}" y="${y}" width="40" height="40"`;
    if (bad[i]) {
      const b = `<rect ${here} class="no"/>${X(x, y, 'none', '#fff')}`;
      if (i === last) {
        mine = `${b}<rect x="${x}" y="${y}" width="40" height="40" class="last1"/>`;
        continue;
      }
      above += b;
    } else if (st[i] === 1) {
      if (!soft) below += `<rect ${here} fill="${k.ground}"/>`;
      above +=
        look === 'c'
          ? `<rect x="${x + 14}" y="${y + 14}" width="12" height="12" fill="${k.mark}"/>`
          : X(x, y, soft ? '#2a1524' : 'none', k.mark);
    } else if (st[i] === 2)
      below += `<rect x="${x + 2}" y="${y + 2}" width="36" height="36" rx="5" fill="${k.home}"/><image href="${headOf()}" x="${x + 1}" y="${y + 1}" width="38" height="38"/>`;
    else if (st[i] === 4)
      above += `<path d="${PAW}" transform="translate(${x + 8} ${y + 8}) scale(.6)" fill="#0f0d0e" stroke="#fff" stroke-width="5" paint-order="stroke"/>`;
    else if (full && why.out.includes(i))
      above += `<g opacity=".6">${X(x, y, soft ? '#2a1524' : 'none', soft ? '#fff' : '#0f0d0e')}</g>`;
    if (keep.size && !keep.has(i)) top += `<rect ${here} class="pale"/>`;
  }
  const around = full ? why.cells : why?.at >= 0 ? [why.at] : [],
    ring = around.length
      ? `<g transform="scale(40)">${['u', 'o'].map(c => `<path class="${c}" d="${outline(n, around)}"/>`).join('')}</g>`
      : '';
  const name =
    last < 0
      ? 'Your last board.'
      : `Your last guess: row ${((last / n) | 0) + 1}, column ${(last % n) + 1}. ${why?.past || ''}`;
  return `<div class="lastb" role="img" aria-label="${name.trim()}"><b>${last < 0 ? 'Your last board' : 'Your last guess'}</b><svg viewBox="${pic.box}">${pic.art.replace(/(id="|url\(#)t/g, '$1lt')}${below}${pic.lines}${above}${top}${ring}${mine}</svg>${why?.past ? `<p>${why.past}</p>` : ''}</div>`;
}
