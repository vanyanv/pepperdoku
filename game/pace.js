// How finely a picture is drawn, so that it keeps moving at 60. One pacer for everything a page draws at the same time.
//   const p = pacer('gl')          the canvases, each under a name of its own. The one that costs most comes first
//   p.frame(now, 'gl')             on every frame that is really drawn, with the time requestAnimationFrame gave
//   p.dots('gl', most = 1)         dots per CSS pixel to draw with now; most: a canvas that never needs full sharpness
// 40 frames (or 1.2 s) under 55 a second, and the first canvas gets coarser. If the coarsest doesn't help, it isn't the dots
// (Low Power Mode shows 30 whatever is drawn): back to sharp, and that rate counts as normal. After 10 smooth seconds it tries
// one step sharper; every try that fails makes the next one wait four times longer.
const FINE = [1, .8, .65, .5], LAST = FINE.length - 1;
export function pacer(...names) {
  const level = Object.fromEntries(names.map(n => [n, 0])); let seen = new Set, was = 0, n = 0, sum = 0, late = 0, from = null, flat = 0, good = 0, wait = 1e4, tried = '';
  const fresh = () => { n = sum = late = 0; seen = new Set; };
  return {
    dots(name, most = 1) { const d = Math.min(2, globalThis.devicePixelRatio || 1) * most; return Math.max(Math.min(d, .75 * most), d * FINE[level[name]]); },
    frame(now, name) {
      if (now === was) { seen.add(name); return; } // two canvases, one frame
      const gap = now - was; was = now; if (gap > 400 || gap < 0) { fresh(); seen.add(name); return; } // it stood still in between
      seen.add(name); if (++n <= 0) return; sum += gap; if (gap > (flat ? flat * 1.2 : 20)) late++; // one long hitch is not a slow chip
      if (n < 40 && (sum < 1200 || n < 6)) return;
      const time = sum, avg = sum / n, used = names.filter(k => seen.has(k)), slow = avg > 18.2 && late > 3; fresh();
      if (flat && avg < flat * .85) { flat = 0; return; } // Low Power Mode is over
      if (!slow || flat && avg < flat * 1.15) {
        from = null; good += time; if (good > 1500) tried = ''; if (good < wait) return;
        const k = used.reverse().find(k => level[k]); if (k) { level[k]--; tried = k; good = 0; n = -6; } return;
      }
      good = 0; n = -6; // the first frames in a new size don't count
      if (tried) { level[tried]++; tried = ''; wait *= 4; return; }
      const k = used.find(k => level[k] < LAST); if (k) { from ||= { avg, level: { ...level } }; level[k] = avg > 29 ? LAST : level[k] + 1; return; }
      if (from && avg > from.avg * .9) { Object.assign(level, from.level); flat = avg; } from = null;
    },
  };
}
