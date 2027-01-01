// The picture of a card laid out on it, what is behind her, and the sheets of depth: counted beside the page, in a worker, so that nothing on the screen waits for it.
// A browser that can't draw in a worker does the same here, in small steps.
import { font, print } from './card-print.js';
const beside = typeof document === 'undefined',
  canvas = (w, h, read) => {
    const c = beside
      ? new OffscreenCanvas(w, h)
      : Object.assign(document.createElement('canvas'), { width: w, height: h });
    return [c, c.getContext('2d', { willReadFrequently: !!read })];
  };
async function bitmap(u) {
  const r = await fetch(u);
  if (!r.ok) throw Error(u + ' ' + r.status);
  const b = await r.blob();
  if (self.createImageBitmap)
    try {
      return await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    } catch {}
  const i = new Image();
  i.src = URL.createObjectURL(b);
  await i.decode();
  URL.revokeObjectURL(i.src);
  return i;
}
/** fills what is not known from its surroundings, softly: halve it until nothing is empty, then go back up */
function fill(px, n, ok, w, h) {
  const L = [{ c: Float32Array.from(px, (v, i) => v * ok[(i / n) | 0]), k: Float32Array.from(ok), w, h }];
  while (L.at(-1).w > 4 && L.at(-1).h > 4) {
    const a = L.at(-1),
      W = a.w >> 1,
      H = a.h >> 1,
      c = new Float32Array(W * H * n),
      k = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        for (const j of [
          2 * y * a.w + 2 * x,
          2 * y * a.w + 2 * x + 1,
          (2 * y + 1) * a.w + 2 * x,
          (2 * y + 1) * a.w + 2 * x + 1,
        ]) {
          k[i] += a.k[j] / 4;
          for (let q = 0; q < n; q++) c[i * n + q] += a.c[j * n + q] / 4;
        }
      }
    L.push({ c, k, w: W, h: H });
  }
  let up = null;
  for (const a of L.reverse()) {
    const o = new Float32Array(a.w * a.h * n);
    for (let y = 0; y < a.h; y++)
      for (let x = 0; x < a.w; x++) {
        const i = y * a.w + x,
          k = a.k[i],
          t = up ? Math.min(1, k * 4) : 1;
        let x0, y0, fx, fy;
        if (t < 1) {
          const X = Math.max(0, Math.min(up.w - 1.001, (x + 0.5) / 2 - 0.5)),
            Y = Math.max(0, Math.min(up.h - 1.001, (y + 0.5) / 2 - 0.5));
          x0 = X | 0;
          y0 = Y | 0;
          fx = X - x0;
          fy = Y - y0;
        }
        for (let q = 0; q < n; q++) {
          let v = k > 1e-4 ? a.c[i * n + q] / k : 0;
          if (t < 1) {
            const b = (y0 * up.w + x0) * n + q,
              d = up.w * n,
              u =
                (up.o[b] * (1 - fx) + up.o[b + n] * fx) * (1 - fy) +
                (up.o[b + d] * (1 - fx) + up.o[b + d + n] * fx) * fy;
            v = v * t + u * (1 - t);
          }
          o[i * n + q] = v;
        }
      }
    up = { o, w: a.w, h: a.h };
  }
  return up.o;
}
const S = [200, 280];
/** the picture laid out on the card, what is behind her, and the two sheets of depth */
export async function make(c, pics, depth, pause) {
  const f = pics + (c.outfit ? 'o_' : '') + c.id,
    room = !c.outfit || c.step > 1,
    get = u =>
      bitmap(u).catch(e => {
        if (!u.startsWith(depth)) throw e;
        /* a card without its picture is none: then the printed one stays */ return null;
      }),
    [b, her, d] = await Promise.all([
      room ? get(f + '-b.webp') : null,
      c.cut ? get(f + '-f.webp') : null,
      get(depth + c.id + '.webp'),
    ]);
  const wide = c.place[0][2] > 950 && c.place.length < 2,
    A = wide ? 840 : 940,
    [art, x] = canvas(A, A * 1.4),
    k = A / 1000,
    put = (x, im, [X, Y, w], k) => im && x.drawImage(im, X * k, Y * k, w * k, ((w * 4) / 3) * k),
    P = c.place[0],
    Q = c.place[1] || P;
  x.imageSmoothingQuality = 'high';
  if (!b) backdrop(x, c, k);
  put(x, b, P, k);
  const [far, y] = canvas(500, 700);
  y.drawImage(art, 0, 0, 500, 700);
  if (her) {
    if (!b || c.outfit) {
      x.save();
      x.shadowColor = 'rgba(15,13,14,.5)';
      x.shadowBlur = 26 * k;
      x.shadowOffsetY = 14 * k;
      put(x, her, Q, k);
      x.restore();
    } else put(x, her, Q, k);
  }
  await pause(); // small copies to count with
  const small = f => {
      const [q, z] = canvas(...S, true);
      f(z, S[0] / 1000);
      return z.getImageData(0, 0, ...S).data;
    },
    N = S[0] * S[1],
    dn = small((z, k) => put(z, d, Q, k)),
    df = her ? small((z, k) => put(z, d, P, k)) : dn,
    v = i => dn[i * 4] / 255,
    w = i => df[i * 4] / 255,
    near = new Float32Array(N),
    nf = new Float32Array(N);
  let m;
  if (her) {
    const al = small((z, k) => put(z, her, Q, k));
    m = i => al[i * 4 + 3] / 255;
  } else
    m = d
      ? i => {
          const t = Math.max(0, Math.min(1, (v(i) - 0.4) / 0.2));
          return t * t * (3 - 2 * t);
        }
      : () => 0;
  for (let i = 0; i < N; i++) {
    near[i] = m(i);
    nf[i] = her ? Math.max(0, Math.min(1, (w(i) - 0.42) / 0.14)) : near[i];
  }
  const grow = (a, up, r) => {
    const o = new Float32Array(N);
    for (let y = 0; y < S[1]; y++)
      for (let x = 0; x < S[0]; x++) {
        let q = a[y * S[0] + x];
        for (let j = -r; j <= r; j++)
          for (let i = -r; i <= r; i++) {
            const X = Math.max(0, Math.min(S[0] - 1, x + i)),
              Y = Math.max(0, Math.min(S[1] - 1, y + j)),
              t = a[Y * S[0] + X];
            q = up ? Math.max(q, t) : Math.min(q, t);
          }
        o[y * S[0] + x] = q;
      }
    return o;
  };
  await pause();
  const inn = grow(near, false, 1);
  await pause();
  const out = grow(nf, true, 2);
  await pause();
  const F = fill(
    Float32Array.from({ length: N }, (_, i) => Math.max(0, Math.min(1, (v(i) - 0.56) / 0.44))),
    1,
    inn.map((x, i) => +(x > 0.9 && dn[i * 4 + 3] > 250)),
    ...S,
  );
  await pause();
  const G = d
    ? fill(
        Float32Array.from({ length: N }, (_, i) => Math.min(1, w(i) / 0.44)),
        1,
        out.map((x, i) => +(x < 0.1 && df[i * 4 + 3] > 250)),
        ...S,
      )
    : new Float32Array(N).fill(0.3);
  await pause();
  const [low, l] = canvas(...S),
    id = l.createImageData(...S);
  for (let i = 0; i < N; i++) {
    id.data[i * 4] = (0.08 + 0.92 * F[i]) * 255;
    id.data[i * 4 + 1] = (0.08 + 0.92 * G[i]) * 255;
    id.data[i * 4 + 2] = near[i] * 255;
    id.data[i * 4 + 3] = 255;
  }
  l.putImageData(id, 0, 0);
  let bg = far;
  await pause();
  if (!her) {
    const px = small(z => z.drawImage(art, 0, 0, ...S)),
      q = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) q[i * 3 + j] = px[i * 4 + j];
    const wider = grow(near, true, 2);
    await pause();
    const r = fill(
      q,
      3,
      wider.map((x, i) => +(x < 0.08 && (!d || df[i * 4 + 3] > 250))),
      ...S,
    );
    await pause();
    const [e, z] = canvas(...S),
      im = z.createImageData(...S);
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < 3; j++) im.data[i * 4 + j] = r[i * 3 + j];
      im.data[i * 4 + 3] = 255;
    }
    z.putImageData(im, 0, 0);
    bg = e;
  }
  await pause();
  let hi = null;
  if (her) {
    const [e, z] = canvas(500, 700);
    put(z, her, Q, 0.5);
    hi = e;
  }
  b?.close?.();
  her?.close?.();
  d?.close?.();
  return { art, bg, low, hi };
}
/** the plain outfits have no room: their own ink, with a pattern in it */
function backdrop(x, c, k) {
  x.save();
  x.scale(k, k);
  x.fillStyle = c.ink;
  x.fillRect(0, 0, 1000, 1400);
  x.fillStyle = 'rgba(255,255,255,.26)';
  const H = new Path2D(
    'M-70 6C-72 -14 -68 -28 -66 -36L-62 -82L-22 -56Q0 -61 22 -56L62 -82L66 -36C68 -28 72 -14 70 6C66 48 36 66 0 66S-66 48 -70 6Z',
  );
  if (c.step) {
    x.beginPath();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.2832,
        b = a + 0.1428;
      x.moveTo(500, 600);
      x.lineTo(500 + Math.sin(a) * 1500, 600 - Math.cos(a) * 1500);
      x.lineTo(500 + Math.sin(b) * 1500, 600 - Math.cos(b) * 1500);
    }
    x.fill();
  } else
    for (let r = 0; r < 10; r++)
      for (let i = 0; i < 7; i++) {
        x.save();
        x.translate(80 + i * 165 + (r % 2 ? 82 : 0), 70 + r * 142);
        x.scale(0.52, 0.52);
        x.fill(H);
        x.restore();
      }
  x.restore();
}

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
/** her outline and what shines on her, both very soft: half of the light comes from this small picture */
export async function soften(her, pause) {
  const W = 156,
    H = 208,
    [, x] = canvas(W, H, true);
  x.imageSmoothingQuality = 'high';
  x.drawImage(her, W * 0.1154, H * 0.1154, W * 0.7692, H * 0.7692);
  const im = x.getImageData(0, 0, W, H),
    d = im.data,
    n = W * H,
    a = [0, 1, 2, 3].map(() => new Float32Array(n));
  await pause(); // in small steps: in one go it took a slow phone 90 ms, right in the middle of the change
  let low = 0,
    side = 0;
  for (let i = 0; i < n; i++) {
    const A = d[i * 4 + 3] / 255;
    if (A > 0.3) {
      low = Math.max(low, ((i / W) | 0) + 1);
      side = Math.max(side, Math.abs((i % W) + 0.5 - W / 2));
    }
    const r = d[i * 4] / 255,
      g = d[i * 4 + 1] / 255,
      b = d[i * 4 + 2] / 255,
      hi = Math.max(r, g, b),
      sat = clamp((hi - Math.min(r, g, b)) * 2.1 - 0.22, 0, 1),
      e = A * clamp(sat * hi * 1.25 - 0.35, 0, 1) ** 2;
    a[0][i] = r * e;
    a[1][i] = g * e;
    a[2][i] = b * e;
    a[3][i] = A;
  }
  const blur = (s, r) => {
    for (let q = 0; q < 2; q++)
      for (const [n1, n2, d1, d2] of [
        [H, W, W, 1],
        [W, H, 1, W],
      ]) {
        const o = new Float32Array(n);
        for (let i = 0; i < n1; i++) {
          let sum = 0;
          for (let j = -r; j < n2; j++) {
            if (j + r < n2) sum += s[i * d1 + (j + r) * d2];
            if (j - r - 1 >= 0) sum -= s[i * d1 + (j - r - 1) * d2];
            if (j >= 0) o[i * d1 + j * d2] = sum / (2 * r + 1);
          }
        }
        s = o;
      }
    return s;
  };
  const g = [];
  for (const q of a.slice(0, 3)) {
    await pause();
    const p = blur(q, 3),
      w = blur(q, 11);
    for (let i = 0; i < n; i++) p[i] = p[i] * 0.55 + w[i] * 1.1;
    g.push(p);
  }
  await pause();
  const al = blur(a[3], 5),
    out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) out[i * 4 + j] = clamp(g[j][i], 0, 1) * 255;
    out[i * 4 + 3] = clamp(al[i], 0, 1) * 255;
  }
  return [W, H, out, (low / H - 0.1154) * 1.3, ((side * 2) / W) * 1.3]; // and where her feet are, 0 to 1, and how much of the width she takes
}
/** as a worker: see card-prep.js */
if (beside)
  onmessage = async ({ data: { id, c, pics, depth, k, font: url, soft } }) => {
    try {
      if (soft) {
        const b = await bitmap(soft),
          made = await soften(b, async () => {});
        b.close?.();
        return postMessage({ id, made });
      }
      if (k) await font(url);
      const m = k ? print(c, k) : await make(c, pics, depth, async () => {}),
        made = {},
        go = [];
      for (const k in m) {
        made[k] = m[k] && m[k].transferToImageBitmap();
        if (made[k]) go.push(made[k]);
      }
      postMessage({ id, made }, go);
    } catch {
      postMessage({ id });
    }
  };
