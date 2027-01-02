// The little shapes that fly around the pack, drawn once on one sheet: two rows of eight places, all white, so that each can get any color.

const PLACE = 128,
  COLUMNS = 8,
  ROWS = 2,
  HALF = PLACE / 2;
const PAW = 'M50 48c-15 0-29 17-29 31 0 9 7 13 15 13 6 0 9-2 14-2s8 2 14 2c8 0 15-4 15-13 0-14-14-31-29-31z';

/** Fills the place with light that fades from the middle. stops: [how far out, how strong] */
function drawGlow(pen, stops) {
  const glow = pen.createRadialGradient(0, 0, 0, 0, 0, 62);
  for (const [at, strength] of stops) glow.addColorStop(at, `rgba(255,255,255,${strength})`);
  pen.fillStyle = glow;
  pen.fillRect(-HALF, -HALF, PLACE, PLACE);
}

/* In the order of their places on the sheet. The middle of the place is 0, 0. */
const DRAWINGS = {
  solid: pen => pen.fillRect(-HALF, -HALF, PLACE, PLACE),
  dot: pen =>
    drawGlow(pen, [
      [0, 1],
      [0.12, 0.62],
      [0.35, 0.24],
      [0.65, 0.06],
      [1, 0],
    ]),
  spark(pen) {
    drawGlow(pen, [
      [0, 0.9],
      [0.2, 0.22],
      [0.5, 0],
    ]);
    pen.fillStyle = '#fff';
    pen.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4,
        radius = i % 2 ? 5 : 60;
      pen.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    pen.fill();
  },
  flake(pen) {
    pen.lineWidth = 7;
    for (let i = 0; i < 6; i++) {
      pen.save();
      pen.rotate((i * Math.PI) / 3);
      pen.beginPath();
      for (const [from, to] of [
        [
          [0, 0],
          [0, -54],
        ],
        [
          [0, -30],
          [-15, -45],
        ],
        [
          [0, -30],
          [15, -45],
        ],
      ]) {
        pen.moveTo(...from);
        pen.lineTo(...to);
      }
      pen.stroke();
      pen.restore();
    }
  },
  paw(pen) {
    pen.translate(-52, -54);
    pen.scale(1.04, 1.04);
    pen.fill(new Path2D(PAW));
    for (const [x, y, width, height, turn] of [
      [15, 43, 10, 14, -22],
      [37, 22, 10.5, 15, -7],
      [63, 22, 10.5, 15, 7],
      [85, 43, 10, 14, 22],
    ]) {
      pen.beginPath();
      pen.ellipse(x, y, width, height, (turn * Math.PI) / 180, 0, 7);
      pen.fill();
    }
  },
  ring(pen) {
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(0, 0, 56, 0, 7);
    pen.stroke();
  },
  heart(pen) {
    pen.beginPath();
    pen.moveTo(0, 48);
    pen.bezierCurveTo(-80, -8, -44, -62, 0, -26);
    pen.bezierCurveTo(44, -62, 80, -8, 0, 48);
    pen.fill();
  },
  star(pen) {
    pen.lineWidth = 10;
    pen.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2,
        radius = i % 2 ? 25 : 52;
      pen.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    pen.closePath();
    pen.fill();
    pen.stroke();
  },
  beam(pen) {
    const across = pen.createLinearGradient(-60, 0, 60, 0);
    [
      [0, 0],
      [0.3, 0.25],
      [0.5, 0.9],
      [0.7, 0.25],
      [1, 0],
    ].forEach(a => across.addColorStop(a[0], `rgba(255,255,255,${a[1]})`));
    pen.fillStyle = across;
    pen.fillRect(-HALF, -HALF, PLACE, PLACE);
    pen.globalCompositeOperation = 'destination-in';
    const upwards = pen.createLinearGradient(0, 62, 0, -62);
    upwards.addColorStop(0, '#000');
    upwards.addColorStop(0.35, 'rgba(0,0,0,.55)');
    upwards.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = upwards;
    pen.fillRect(-HALF, -HALF, PLACE, PLACE);
  },
  curl(pen) {
    pen.lineWidth = 17;
    pen.lineCap = 'butt';
    pen.beginPath();
    pen.moveTo(-58, 0);
    pen.bezierCurveTo(-34, -50, -12, -40, 0, 0);
    pen.bezierCurveTo(12, 40, 34, 50, 58, 0);
    pen.stroke();
  },
  tri(pen) {
    pen.beginPath();
    pen.moveTo(-50, 44);
    pen.lineTo(50, 30);
    pen.lineTo(-6, -52);
    pen.fill();
  },
  /* The Sin Pack: a coin with a fish on it */
  coin(pen) {
    const disc = (radius, color) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(0, 0, radius, 0, 7);
      pen.fill();
    };
    disc(58, '#8a8a8a');
    disc(54, '#fff');
    disc(44, '#7d7d7d');
    disc(41, '#d2d2d2');
    pen.fillStyle = '#6e6e6e';
    pen.beginPath();
    pen.ellipse(-5, 0, 23, 14, 0, 0, 7);
    pen.fill();
    pen.beginPath();
    pen.moveTo(12, 0);
    pen.lineTo(32, -15);
    pen.lineTo(27, 0);
    pen.lineTo(32, 15);
    pen.fill();
    disc(0, '#000');
    pen.fillStyle = '#fff';
    pen.beginPath();
    pen.arc(-16, -4, 3.2, 0, 7);
    pen.fill();
  },
};

/**
 * Draws the sheet. rest: a quiet moment, between two steps.
 * @returns {Promise<{ sheet: HTMLCanvasElement, places: Object<string, number[]> }>} places: [left, top, right, bottom] of each shape, as parts of the sheet
 */
export async function drawShapeSheet(rest) {
  const width = PLACE * COLUMNS,
    height = PLACE * ROWS,
    sheet = document.createElement('canvas'),
    places = {};
  sheet.width = width;
  sheet.height = height;
  const pen = sheet.getContext('2d');
  let at = 0;
  for (const [name, draw] of Object.entries(DRAWINGS)) {
    if (at === COLUMNS) await rest();
    const left = (at % COLUMNS) * PLACE,
      top = Math.floor(at / COLUMNS) * PLACE;
    pen.save();
    pen.beginPath();
    pen.rect(left + 1, top + 1, PLACE - 2, PLACE - 2);
    pen.clip();
    pen.translate(left + HALF, top + HALF);
    pen.fillStyle = pen.strokeStyle = '#fff';
    pen.lineCap = pen.lineJoin = 'round';
    draw(pen);
    pen.restore();
    places[name] = [(left + 2) / width, (top + 2) / height, (left + PLACE - 2) / width, (top + PLACE - 2) / height];
    at++;
  }
  await rest();
  return { sheet, places };
}
