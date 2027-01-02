// The back of every card: Pepper from behind. Her tail asks the question.
import { furAlong, measurePath } from './print-fur.js';
import { BLACK, LIME } from '../data/inks.js';
import { WHITE, outline, rays, rectangle } from './print-shapes.js';

/** p: a pen of print-pen.js, c.shape: the outline of the card */
export function printBack(p, c) {
  p.shape(rectangle(-5, -5, 1010, 1410), LIME, 0.3, 0.3);
  p.shape(rays(640, 420, 44), '#c6d81c', 0.85, 0.5);
  const cat = () => {
    const T =
        'M470 1235C700 1230 800 1130 800 990C800 850 700 760 720 620C735 520 830 470 830 350C830 230 740 170 640 170C545 170 490 235 490 318',
      B =
        'M330 640C330 640 322 520 268 470C250 560 246 600 236 640C196 690 184 750 200 810C170 860 176 900 190 930C120 1010 104 1160 140 1250C160 1290 220 1304 380 1304S600 1290 620 1250C656 1160 640 1010 570 930C584 900 590 860 560 810C576 750 564 690 524 640C514 600 510 560 492 470C438 520 430 640 430 640Q380 618 330 640Z';
    const thick = (n = 0) => p.line(T, BLACK, 190, 0, 0.5, n ? [n, 9999] : [9999]);
    thick();
    p.shape(furAlong(measurePath(T), 78, 128, 120), BLACK, 0, 0.5);
    p.shape(B, LIME, 0.3, 0.3);
    p.line(B, LIME, 40, 0.3, 0.3);
    thick(250);
    p.shape(B, BLACK, 0, 0.85);
    p.shape(furAlong(measurePath(B), 0, 30, 150, 1), BLACK, 0, 0.5);
    for (const d of [
      'M236 905Q380 968 524 905',
      'M196 1240C170 1140 196 1040 250 985',
      'M564 1240C590 1140 564 1040 510 985',
      'M286 520Q300 560 306 610',
      'M474 520Q460 560 454 610',
    ])
      p.line(d, LIME, 9, 1, 1, [9999]);
    const t = measurePath(T),
      L = t.getTotalLength(),
      a = L * 0.3,
      s = (L - a) / 9;
    for (let k = 0; k < 9; k++) {
      let d = '';
      for (let i = 0; i <= 12; i++) {
        const q = t.getPointAtLength(a + k * s + ((s - 52) * i) / 12);
        d += (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1);
      }
      p.line(d, LIME, 17, 1, 1, [9999]);
    }
  };
  c.shape ? p.move(500, 740, 0, c.shape === 'pillow' ? 0.72 : 0.86, () => p.move(-500, -700, 0, 1, cat)) : cat();
  p.line(outline(c.shape, 7), BLACK, 14, 0, 0.3);
  p.line(outline(c.shape, 24), WHITE, 7, 1, 0.9);
}
