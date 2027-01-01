// Draws on both plates of a card at once: the inks, and what they are made of (red = foil, green = height, blue = where she may step over the print).
// foil and height run from 0 to 1. The font is Anybody, which has to be loaded before: see card-print.js.
import { BLACK } from './print-shapes.js';

/** The widths of the font: what a canvas calls them, and what they are in percent. */
export const WIDTHS = [
  ['ultra-condensed', 50],
  ['extra-condensed', 62.5],
  ['condensed', 75],
  ['semi-condensed', 87.5],
  ['normal', 100],
  ['semi-expanded', 112.5],
  ['expanded', 125],
  ['extra-expanded', 150],
];

/** inks, plate: the two canvases, as drawing contexts */
export function createPen(inks, plate) {
  const material = (f, h) => `rgb(${Math.round(f * 255)},${Math.round(h * 255)},0)`,
    both = f => {
      f(inks, false);
      f(plate, true);
    };
  const pen = {
    /** Fills a path. o: how wide its outline is, oh: how high; rule: of the filling */
    shape(d, ink, foil = 0, h = 0.5, o = 0, oh = h, rule = 'nonzero') {
      const q = new Path2D(d);
      both((c, isPlate) => {
        c.fillStyle = isPlate ? material(foil, h) : ink;
        c.fill(q, rule);
        if (o) {
          c.lineWidth = o;
          c.lineJoin = 'miter';
          c.miterLimit = 3;
          c.strokeStyle = isPlate ? material(0, oh) : BLACK;
          c.stroke(q);
        }
      });
    },
    /** Draws along a path. w: how wide, dash: as for setLineDash */
    line(d, ink, w, foil = 0, h = 0, dash) {
      const q = new Path2D(d);
      both((c, isPlate) => {
        c.lineWidth = w;
        c.lineJoin = 'round';
        c.lineCap = dash ? 'round' : 'butt';
        c.setLineDash(dash || []);
        c.strokeStyle = isPlate ? material(foil, h) : ink;
        c.stroke(q);
        c.setLineDash([]);
      });
    },
    /** Where she may step over the print. */
    step(d) {
      plate.globalCompositeOperation = 'lighter';
      plate.fillStyle = '#00f';
      plate.fill(new Path2D(d));
      plate.globalCompositeOperation = 'source-over';
    },
    /** f draws, and only what is inside the path stays. */
    inside(d, f, rule = 'nonzero') {
      both(c => {
        c.save();
        c.clip(new Path2D(d), rule);
      });
      f();
      both(c => c.restore());
    },
    /** f draws from another place, turned by r and s times as large. */
    move(x, y, r, s, f) {
      both(c => {
        c.save();
        c.translate(x, y);
        c.rotate(r);
        c.scale(s, s);
      });
      f();
      both(c => c.restore());
    },
    /** How wide a text is. wd: a width of WIDTHS, wt: how bold */
    wide(t, size, wd, wt) {
      inks.font = `${wt} ${wd} 100px Anybody`;
      return (inks.measureText(t).width * size) / 100;
    },
    /**
     * How a text gets as wide as w: { k: the width of the font, size, sx: how much it is stretched }. lo, hi: how narrow and how wide the letters may be, in percent.
     * A canvas knows only the steps in WIDTHS. What is missing is a stretch of a few percent.
     */
    fit(t, w, size, wt = 900, lo = 50, hi = 150) {
      const l = WIDTHS.filter(a => a[1] >= lo - 6 && a[1] <= hi + 6);
      let b = null;
      for (const [k, v] of l) {
        const n = pen.wide(t, size, k, wt);
        if (!b || Math.abs(Math.log(w / n)) < Math.abs(Math.log(w / b.n))) b = { k, n, v };
      }
      const s = w / b.n;
      if (s < 0.93) return { k: b.k, size: size * s, sx: 1 };
      return { k: b.k, size, sx: Math.min(s, 1.09) };
    },
    /** f: what fit gave, o: how wide the outline is, oh: how high, a: where x is on it */
    text(t, x, y, f, wt, ink, { foil = 0, h = 0, o = 0, oh = h, a = 'left' } = {}) {
      both((c, isPlate) => {
        c.save();
        c.translate(x, y);
        c.scale(f.sx || 1, 1);
        c.font = `${wt} ${f.k} ${f.size}px Anybody`;
        c.textAlign = a;
        if (o) {
          c.lineWidth = o;
          c.lineJoin = 'miter';
          c.miterLimit = 3;
          c.strokeStyle = isPlate ? material(0, oh) : BLACK;
          c.strokeText(t, 0, 0);
        }
        if (ink) {
          c.fillStyle = isPlate ? material(foil, h) : ink;
          c.fillText(t, 0, 0);
        }
        c.restore();
      });
    },
  };
  return pen;
}
