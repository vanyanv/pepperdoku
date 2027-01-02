// The last board, small, beside Pepper when no life is left.
import { headAddress, placedPicture, poseAddress } from '../../parts/pepper-pictures.js';
import { CROSS, MAYBE, PEPPER } from '../../rules/board-logic.js';
import { outline } from '../../board/board-answers.js';
import { printed, tints } from '../../board/board-drawing.js';
import { BLACK, PLUM, sewn } from '../../board/board-inks.js';
import { PAW_PATH } from '../../board/board-markup.js';
import { choosePrints, patchesOf } from '../../board/board-prints.js';

/** The board as it was when the last life went, small, with the guess that took it and why. g: { n, r, st, bad, last, why }. last is -1 when the page was loaded since, and then nobody knows which it was. */
export function lastBoard({ n, r, st, bad, last, why }, look, prints) {
  const S = 40,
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
    } else if (st[i] === CROSS) {
      if (!soft) below += `<rect ${here} fill="${k.ground}"/>`;
      above +=
        look === 'c'
          ? `<rect x="${x + 14}" y="${y + 14}" width="12" height="12" fill="${k.mark}"/>`
          : X(x, y, soft ? PLUM : 'none', k.mark);
    } else if (st[i] === PEPPER)
      below += `<rect x="${x + 2}" y="${y + 2}" width="36" height="36" rx="5" fill="${k.home}"/><image href="${headAddress()}" x="${x + 1}" y="${y + 1}" width="38" height="38"/>`;
    else if (st[i] === MAYBE)
      above += `<path d="${PAW_PATH}" transform="translate(${x + 8} ${y + 8}) scale(.6)" fill="#0f0d0e" stroke="#fff" stroke-width="5" paint-order="stroke"/>`;
    else if (full && why.out.includes(i))
      above += `<g opacity=".6">${X(x, y, soft ? PLUM : 'none', soft ? '#fff' : BLACK)}</g>`;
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

/** Pepper in the yarn, with that board beside her, for endPoster(). */
export const yarnBeside = board =>
  placedPicture(
    poseAddress('yarn'),
    '1100/1086',
    'var(--yarn)',
    'auto',
    'calc(var(--slab) + var(--lift, 0px) - 2cqh)',
  ) + board;
/** How high the number stands over the two. */
export const ABOVE_BOARD = 'calc(var(--slab) + var(--lift, 0px) + var(--lost))';
/** The poster is a button, and a button says only its own label: this puts the board into it. */
export function nameLastBoard(screen) {
  const poster = screen.querySelector('.poster');
  poster.setAttribute(
    'aria-label',
    `${poster.getAttribute('aria-label')}. ${poster.querySelector('.lastb').getAttribute('aria-label')}`,
  );
}
