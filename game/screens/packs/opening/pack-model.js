// The pack in your hand, and everything that flies: one see-through canvas over the cards, drawn by the graphics chip.
// The pack is a soft foil bag. It leans and turns with the finger, its light runs over it, and its seam opens exactly as far as the finger has gone.
const VS = `attribute vec2 g;uniform vec2 uRes,uAt,uSize;uniform mat3 uM;uniform float uSide,uStrip,uFront,uDir,uOpen,uPuff,uT;uniform vec4 uFly;varying vec2 v;varying vec3 n,pos;varying float back;
const float CUT=.088;
float puff(vec2 p){float a=clamp(p.x,0.,1.),b=clamp((p.y-.055)/.89,0.,1.);return pow(max(sin(3.1416*a),0.),.55)*pow(max(sin(3.1416*b),0.),.42);}
void main(){vec2 p=g;if(uStrip>.5)p.y=g.y*.1;else p.y=.075+g.y*.925;v=p;
 float torn=uDir>0.?uFront-p.x:p.x-(1.-uFront);back=torn;
 float e=.004,z=puff(p),k=uPuff*uSize.x;n=normalize(vec3(-(puff(p+vec2(e,0))-puff(p-vec2(e,0)))/(2.*e)*uPuff,-(puff(p+vec2(0,e))-puff(p-vec2(0,e)))/(2.*e)*uPuff*uSize.x/uSize.y,1.));
 vec3 q=vec3((p.x-.5)*uSize.x,(p.y-.5)*uSize.y,z*k+.8);
 float gape=smoothstep(0.,.35,torn)*uOpen*exp(-max(p.y-CUT,0.)*9.);
 if(uStrip<.5){q.z+=gape*uSize.x*.075;q.y+=gape*uSize.x*.012;n.y+=gape*.5;}
 else if(torn>0.){float R=uSize.x*.17,d=torn*uSize.x,a=min(d/R,2.5),o=max(d-2.5*R,0.);vec2 c=vec2(sin(a),1.-cos(a))*R+vec2(cos(a),sin(a))*o;float x0=((uDir>0.?uFront:1.-uFront)-.5)*uSize.x;q.x=x0-sign(uDir)*c.x;q.z+=c.y*.75;q.y-=c.y*.62;n=normalize(vec3(sign(uDir)*sin(a)*.9,-.2,cos(a)));}
 if(uSide<0.){q.z=-q.z;n.z=-n.z;}
 if(uStrip>.5&&uFly.w>0.){float s=sin(uFly.z),co=cos(uFly.z);q.xy=mat2(co,s,-s,co)*(q.xy-vec2(0,-.45*uSize.y))+vec2(0,-.45*uSize.y)+uFly.xy;}
 q=uM*q;n=normalize(uM*n);pos=q;float w=1500./(1500.-q.z);vec2 s=uAt+q.xy*w;gl_Position=vec4(s.x/uRes.x*2.-1.,1.-s.y/uRes.y*2.,-q.z/3000.,1.);}`;
const FS = `precision highp float;uniform sampler2D uTex;uniform vec2 uSize;uniform float uSide,uStrip,uFront,uDir,uT,uHot,uFade;uniform vec3 uInk;varying vec2 v;varying vec3 n,pos;varying float back;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float strip(float x,float a,float w){x=(x-a)/w;return exp(-x*x);}
void main(){float jag=.088+(vn(vec2(v.x*26.,3.))-.5)*.010+(vn(vec2(v.x*90.,7.))-.5)*.004,d=v.y-jag;
 if(uStrip>.5?d>0.:d<0.)discard;vec4 t=texture2D(uTex,vec2(uSide<0.?1.-v.x:v.x,v.y));if(t.a<.4)discard;
 vec3 N=normalize(n+vec3(vn(v*vec2(9.,14.))-.5,vn(v*vec2(10.,13.)+40.)-.5,0.)*.34+vec3(vn(v*vec2(34.,46.))-.5,vn(v*vec2(31.,44.)+9.)-.5,0.)*.13);if(N.z<0.)N=-N;
 vec3 R=reflect(vec3(0,0,-1),N);float sh=strip(R.x*.9+R.y*-.42,.22,.13)+.8*strip(R.x*.86-R.y*.5,-.42,.09)+.5*strip(R.y,-.72,.2);
 float dif=clamp(dot(N,normalize(vec3(-.35,-.55,.8))),0.,1.);vec3 c=t.rgb/t.a;float lu=dot(c,vec3(.3,.6,.1));
 vec3 hue=.5+.5*cos(6.283*(R.x*1.1+R.y*.8+v.y*.5+vec3(0.,.33,.67)));
 c=c*(.62+.52*dif)+(vec3(.55)+hue*.5)*sh*(.20+.34*lu)+hue*.09*(1.-dif);
 float tr=smoothstep(-.004,.004,back),lip=exp(-abs(d)*190.)*tr;c=mix(c,vec3(.93,.95,1.)*(.7+.4*vn(v*vec2(160.,400.))),lip*.95);
 c+=uInk*uHot*tr*exp(-abs(d)*(uStrip>.5?26.:13.))*1.15;
 if(gl_FrontFacing==false&&uStrip>.5)c=mix(vec3(.72,.74,.8)*(.5+.6*dif)+sh*.5,c,.12);
 gl_FragColor=vec4(min(c,1.),1.)*uFade;}`;
const PV =
    'attribute vec2 p,q;attribute vec4 c;attribute float m;uniform vec2 s;varying vec2 u;varying vec4 k;varying float n;void main(){u=q;k=c;n=m;gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0,1);}',
  PF =
    'precision mediump float;uniform sampler2D t;varying vec2 u;varying vec4 k;varying float n;void main(){vec4 x=texture2D(t,u)*k.a;gl_FragColor=vec4(k.rgb*x.rgb,x.a*(1.-n));}';
export const PAW = 'M50 48c-15 0-29 17-29 31 0 9 7 13 15 13 6 0 9-2 14-2s8 2 14 2c8 0 15-4 15-13 0-14-14-31-29-31z';
const NX = 30,
  NY = 30,
  MAX = 3600,
  R = (a = 1, b = 0) => b + Math.random() * (a - b);
/** rest: a quiet moment, between two steps, so the page behind never stops for all of it at once. */
export async function stage(cv, pace, rest = async () => {}) {
  const g = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!g) return null;
  await rest();
  const U = {},
    A = {},
    T = {};
  const prog = (k, vs, fs) => {
    const p = g.createProgram();
    for (const [t, s] of [
      [g.VERTEX_SHADER, vs],
      [g.FRAGMENT_SHADER, fs],
    ]) {
      const o = g.createShader(t);
      g.shaderSource(o, s);
      g.compileShader(o);
      if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o));
      g.attachShader(p, o);
    }
    g.linkProgram(p);
    const u = (U[k] = { p });
    for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--;) {
      const n = g.getActiveUniform(p, i).name;
      u[n] = g.getUniformLocation(p, n);
    }
    return p;
  };
  const bag = prog('bag', VS, FS);
  await rest();
  const fly = prog('fly', PV, PF);
  await rest();
  const grid = g.createBuffer(),
    idx = g.createBuffer(),
    buf = g.createBuffer(),
    V = new Float32Array(MAX * 9);
  let n = 0,
    W = 1,
    H = 1;
  {
    const a = [],
      b = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) a.push(i / NX, j / NY);
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const q = j * (NX + 1) + i;
        b.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1);
      }
    g.bindBuffer(g.ARRAY_BUFFER, grid);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(a), g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, idx);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(b), g.STATIC_DRAW);
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, V.byteLength, g.DYNAMIC_DRAW);
  }
  const tex = (k, src, w, h) => {
    const old = T[k],
      x = (T[k] = g.createTexture()),
      D = g.TEXTURE_2D;
    g.bindTexture(D, x);
    g.texParameteri(D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.texParameteri(D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (src) g.texImage2D(D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
    else g.texImage2D(D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    if (old) g.deleteTexture(old);
    return x;
  };
  const use = k => {
    g.useProgram(U[k].p);
    for (let i = 0; i < 4; i++) g.disableVertexAttribArray(i);
    if (k === 'bag') {
      g.bindBuffer(g.ARRAY_BUFFER, grid);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, idx);
      const l = g.getAttribLocation(bag, 'g');
      g.enableVertexAttribArray(l);
      g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    } else {
      g.bindBuffer(g.ARRAY_BUFFER, buf);
      for (const [a, z, o] of [
        ['p', 2, 0],
        ['q', 2, 8],
        ['c', 4, 16],
        ['m', 1, 32],
      ]) {
        const l = (A[a] ??= g.getAttribLocation(fly, a));
        g.enableVertexAttribArray(l);
        g.vertexAttribPointer(l, z, g.FLOAT, false, 36, o);
      }
    }
  };
  /* the little shapes, two rows of eight */
  const AT = {},
    sheet = document.createElement('canvas');
  sheet.width = 1024;
  sheet.height = 256;
  {
    const x = sheet.getContext('2d'),
      cell = (i, k, f) => {
        const X = (i % 8) * 128,
          Y = (i >> 3) * 128;
        x.save();
        x.beginPath();
        x.rect(X + 1, Y + 1, 126, 126);
        x.clip();
        x.translate(X + 64, Y + 64);
        x.fillStyle = x.strokeStyle = '#fff';
        x.lineCap = x.lineJoin = 'round';
        f();
        x.restore();
        AT[k] = [(X + 2) / 1024, (Y + 2) / 256, (X + 126) / 1024, (Y + 126) / 256];
      },
      rad = s => {
        const r = x.createRadialGradient(0, 0, 0, 0, 0, 62);
        s.forEach(a => r.addColorStop(a[0], `rgba(255,255,255,${a[1]})`));
        x.fillStyle = r;
        x.fillRect(-64, -64, 128, 128);
      };
    cell(0, 'solid', () => x.fillRect(-64, -64, 128, 128));
    cell(1, 'dot', () =>
      rad([
        [0, 1],
        [0.12, 0.62],
        [0.35, 0.24],
        [0.65, 0.06],
        [1, 0],
      ]),
    );
    cell(2, 'spark', () => {
      rad([
        [0, 0.9],
        [0.2, 0.22],
        [0.5, 0],
      ]);
      x.fillStyle = '#fff';
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4,
          r = i % 2 ? 5 : 60;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.fill();
    });
    cell(3, 'flake', () => {
      x.lineWidth = 7;
      for (let i = 0; i < 6; i++) {
        x.save();
        x.rotate((i * Math.PI) / 3);
        x.beginPath();
        for (const [a, b] of [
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
          x.moveTo(...a);
          x.lineTo(...b);
        }
        x.stroke();
        x.restore();
      }
    });
    cell(4, 'paw', () => {
      x.translate(-52, -54);
      x.scale(1.04, 1.04);
      x.fill(new Path2D(PAW));
      for (const [a, b, r, s, t] of [
        [15, 43, 10, 14, -22],
        [37, 22, 10.5, 15, -7],
        [63, 22, 10.5, 15, 7],
        [85, 43, 10, 14, 22],
      ]) {
        x.beginPath();
        x.ellipse(a, b, r, s, (t * Math.PI) / 180, 0, 7);
        x.fill();
      }
    });
    cell(5, 'ring', () => {
      x.lineWidth = 3;
      x.beginPath();
      x.arc(0, 0, 56, 0, 7);
      x.stroke();
    });
    cell(6, 'heart', () => {
      x.beginPath();
      x.moveTo(0, 48);
      x.bezierCurveTo(-80, -8, -44, -62, 0, -26);
      x.bezierCurveTo(44, -62, 80, -8, 0, 48);
      x.fill();
    });
    cell(7, 'star', () => {
      x.lineWidth = 10;
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2,
          r = i % 2 ? 25 : 52;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath();
      x.fill();
      x.stroke();
    });
    await rest();
    cell(8, 'beam', () => {
      const l = x.createLinearGradient(-60, 0, 60, 0);
      [
        [0, 0],
        [0.3, 0.25],
        [0.5, 0.9],
        [0.7, 0.25],
        [1, 0],
      ].forEach(a => l.addColorStop(a[0], `rgba(255,255,255,${a[1]})`));
      x.fillStyle = l;
      x.fillRect(-64, -64, 128, 128);
      x.globalCompositeOperation = 'destination-in';
      const v = x.createLinearGradient(0, 62, 0, -62);
      v.addColorStop(0, '#000');
      v.addColorStop(0.35, 'rgba(0,0,0,.55)');
      v.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = v;
      x.fillRect(-64, -64, 128, 128);
    });
    cell(9, 'curl', () => {
      x.lineWidth = 17;
      x.lineCap = 'butt';
      x.beginPath();
      x.moveTo(-58, 0);
      x.bezierCurveTo(-34, -50, -12, -40, 0, 0);
      x.bezierCurveTo(12, 40, 34, 50, 58, 0);
      x.stroke();
    });
    cell(10, 'tri', () => {
      x.beginPath();
      x.moveTo(-50, 44);
      x.lineTo(50, 30);
      x.lineTo(-6, -52);
      x.fill();
    });
    cell(11, 'coin', () => {
      const o = (r, c) => {
        x.fillStyle = c;
        x.beginPath();
        x.arc(0, 0, r, 0, 7);
        x.fill();
      };
      o(58, '#8a8a8a');
      o(54, '#fff');
      o(44, '#7d7d7d');
      o(41, '#d2d2d2');
      x.fillStyle = '#6e6e6e';
      x.beginPath();
      x.ellipse(-5, 0, 23, 14, 0, 0, 7);
      x.fill();
      x.beginPath();
      x.moveTo(12, 0);
      x.lineTo(32, -15);
      x.lineTo(27, 0);
      x.lineTo(32, 15);
      x.fill();
      o(0, '#000');
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(-16, -4, 3.2, 0, 7);
      x.fill();
    }); // The Sin Pack: a coin with a fish on it
    await rest();
    tex('at', sheet);
    await rest();
  }
  const flush = () => {
    if (!n) return;
    g.bufferSubData(g.ARRAY_BUFFER, 0, V.subarray(0, n * 9));
    g.drawArrays(g.TRIANGLES, 0, n);
    n = 0;
  };
  /** one shape: k, middle, size, turn, color with see-through, add 1 = light */
  const put = (k, x, y, w, h, r, c, a, add) => {
    if (n > MAX - 6) flush();
    const t = AT[k],
      C = Math.cos(r),
      Z = Math.sin(r),
      X = w / 2,
      Y = h / 2;
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const o = n++ * 9;
      V[o] = x + i * X * C - j * Y * Z;
      V[o + 1] = y + i * X * Z + j * Y * C;
      V[o + 2] = t[i < 0 ? 0 : 2];
      V[o + 3] = t[j < 0 ? 1 : 3];
      V[o + 4] = c[0];
      V[o + 5] = c[1];
      V[o + 6] = c[2];
      V[o + 7] = a;
      V[o + 8] = add;
    }
  };
  const bits = [],
    bit = (k, x, y, o = {}) => {
      if (bits.length > 320) bits.shift();
      bits.push({
        k,
        x,
        y,
        vx: 0,
        vy: 0,
        g: 0,
        d: 0.6,
        r: R(6.3),
        vr: R(4, -4),
        s: 14,
        q: 1,
        life: 1,
        age: 0,
        c: [1, 1, 1],
        a: 1,
        add: 0,
        flip: 0,
        sw: 0,
        grow: 0,
        ...o,
        ...(k === 'coin' && { c: [1, 0.78, 0.26], add: 0, flip: 5 }),
      });
    };
  /** many at once. dir and spread: where they go; sz: how large; col: one color or a list */
  const burst = (k, x, y, many, v, { dir, spread = 1, sz = 14, col, box = [12, 12], ...o } = {}) => {
    for (let i = 0; i < many; i++) {
      const a = dir != null ? dir + R(0.5, -0.5) * spread : R(6.283),
        s = v * R(1.15, 0.2);
      bit(Array.isArray(k) ? k[i % k.length] : k, x + R(box[0], -box[0]), y + R(box[1], -box[1]), {
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: R(1.3, 0.6),
        ...o,
        s: sz * R(1.3, 0.4),
        c: col ? (Array.isArray(col[0]) ? col[i % col.length] : col) : [1, 1, 1],
      });
    }
  };
  const run = dt => {
    for (let i = bits.length; i--;) {
      const b = bits[i];
      b.age += dt;
      if (b.age > b.life || (b.y > H + 90 && b.vy > 0)) {
        bits.splice(i, 1);
        continue;
      }
      if (b.age < 0) continue;
      const f = Math.exp(-b.d * dt);
      b.vx *= f;
      b.vy = b.vy * f + b.g * dt;
      b.x += (b.vx + (b.sw ? Math.sin(b.age * 2.4 + b.r) * b.sw : 0)) * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      const u = b.age / b.life,
        s = b.s * (1 + b.grow * u);
      put(
        b.k,
        b.x,
        b.y,
        s,
        s * b.q * (b.flip ? Math.cos(b.age * b.flip + b.r) * 0.9 + 0.1 : 1),
        b.k === 'beam' ? b.tilt || 0 : b.r,
        b.c,
        b.a * Math.min(1, (1 - u) * 3) * Math.min(1, b.age * 14),
        b.add,
      );
    }
  };
  const m = new Float32Array(9),
    turn = (rx, ry, rz) => {
      const a = Math.cos(ry),
        b = Math.sin(ry),
        c = Math.cos(rx),
        d = Math.sin(rx),
        e = Math.cos(rz),
        f = Math.sin(rz),
        x = [a, d * b, -c * b, 0, c, d, b, -d * a, c * a];
      for (let i = 0; i < 9; i += 3) {
        m[i] = e * x[i] - f * x[i + 1];
        m[i + 1] = f * x[i] + e * x[i + 1];
        m[i + 2] = x[i + 2];
      }
      return m;
    };
  /** o: x y w h, rx ry rz, front 0..1, dir 1 or -1 (which way the seam opens), open, hot, ink, fly [x y turn on], half: only the front, for when cards come out from behind it */
  const sack = (o, t) => {
    use('bag');
    const u = U.bag;
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    g.uniform2f(u.uRes, W, H);
    g.uniform2f(u.uAt, o.x, o.y);
    g.uniform2f(u.uSize, o.w, o.h);
    g.uniformMatrix3fv(u.uM, false, turn(o.rx, o.ry, o.rz));
    g.uniform1f(u.uFront, o.front);
    g.uniform1f(u.uDir, o.dir);
    g.uniform1f(u.uOpen, o.open);
    g.uniform1f(u.uPuff, o.puff ?? 0.1);
    g.uniform1f(u.uT, t);
    g.uniform1f(u.uHot, o.hot);
    g.uniform3f(u.uInk, ...o.ink);
    g.uniform4f(u.uFly, ...(o.fly || [0, 0, 0, 0]));
    g.activeTexture(g.TEXTURE0);
    const part = (side, strip) => {
      g.bindTexture(g.TEXTURE_2D, T[side > 0 ? 'front' : 'rear']);
      g.uniform1f(u.uSide, side);
      g.uniform1f(u.uStrip, strip);
      g.uniform1f(u.uFade, strip ? (o.stripA ?? 1) : 1);
      g.drawElements(g.TRIANGLES, NX * NY * 6, g.UNSIGNED_SHORT, 0);
    };
    if (!o.half) part(-1, 0);
    part(1, 0);
    if ((o.stripA ?? 1) > 0) {
      part(-1, 1);
      part(1, 1);
    }
    g.disable(g.DEPTH_TEST);
  };
  return {
    g,
    bits,
    bit,
    burst,
    put,
    sack,
    tex,
    at: () => [W, H],
    size(w, h) {
      W = w;
      H = h;
      const d = Math.min(pace.dots('fx'), 2),
        a = Math.round(w * d),
        b = Math.round(h * d);
      if (cv.width !== a || cv.height !== b) {
        cv.width = a;
        cv.height = b;
      }
    },
    begin() {
      g.viewport(0, 0, cv.width, cv.height);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    },
    /** everything between these two is a flat shape */
    flat(f) {
      use('fly');
      g.uniform2f(U.fly.s, W, H);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, T.at);
      f();
      flush();
    },
    run,
    /** Both sides of the bag, sent to the chip a strip at a time (tools/rear.cjs makes the back). rest: a quiet moment, between two steps */
    async dress(img, back, rest = async () => {}) {
      for (const [k, i] of [
        ['front', img],
        ['rear', back],
      ]) {
        if (!self.createImageBitmap) {
          tex(k, i);
          await rest();
          continue;
        }
        const { width: w, height: h } = i,
          x = tex(k, null, w, h);
        for (let y = 0; y < h; y += 151) {
          const b = await createImageBitmap(i, 0, y, w, Math.min(151, h - y));
          await rest();
          g.bindTexture(g.TEXTURE_2D, x);
          g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          g.texSubImage2D(g.TEXTURE_2D, 0, 0, y, g.RGBA, g.UNSIGNED_BYTE, b);
          b.close();
        }
      }
      return img.width / img.height;
    },
    free() {
      g.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
