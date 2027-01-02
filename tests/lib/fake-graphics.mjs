// A graphics chip, a canvas and a page that draw nothing but remember what they were asked. So node can tell what the code in game/graphics/ sends to the
// chip, letter by letter, without a browser. For golden-graphics.mjs.
import { createHash } from 'node:crypto';

export const hashOf = text => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** Shader text without comments and without the white space that means nothing: only between two words, and the ends of # lines. */
export const plainShader = text =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, '')
    .split('\n')
    .map(line => (/^\s*#/.test(line) ? '\u0001' + line.trim().replace(/\s+/g, ' ') + '\u0001' : line))
    .join('\n')
    .split('\u0001')
    .map(part =>
      part.startsWith('#')
        ? part
        : part
            .replace(/\s+/g, ' ')
            .replace(/ ?([^\w ]) ?/g, '$1')
            .trim(),
    )
    .filter(Boolean)
    .join('\n');

const round = value => (typeof value === 'number' ? +value.toPrecision(7) : value);
/** What a call was given, short enough to compare */
const shown = value => {
  if (value == null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') return round(value);
  if (value.label) return value.label;
  if (ArrayBuffer.isView(value)) {
    const all = [...value].map(round).join();
    return `${value.constructor.name}(${value.length}) ${all.length < 200 ? all : hashOf(all)}`;
  }
  if (Array.isArray(value)) return value.map(shown);
  return value.constructor?.name ?? 'object';
};

/* ---------- WebGL ---------- */
const BITS = { COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256 };
/** Every context that was asked for, in order */
export const contexts = [];
function fakeWebGl(canvas, kind, options) {
  const calls = [],
    counts = {},
    programs = [],
    textures = [],
    bound = {},
    unpack = {};
  let unit = 'TEXTURE00';
  const make = (type, more) => {
    counts[type] = (counts[type] || 0) + 1;
    return { label: `${type}${counts[type]}`, ...more };
  };
  const answers = {
    createShader: type => make('shader', { type }),
    shaderSource(shader, text) {
      shader.text = text;
    },
    createProgram() {
      const program = make('program', { shaders: [] });
      programs.push(program);
      return program;
    },
    attachShader(program, shader) {
      program.shaders.push(shader);
    },
    getProgramParameter: (program, what) => (what === 'ACTIVE_UNIFORMS' ? uniformNames(program).length : true),
    getShaderParameter: () => true,
    getProgramInfoLog: () => '',
    getShaderInfoLog: () => '',
    getActiveUniform: (program, i) => ({ name: uniformNames(program)[i] }),
    getUniformLocation: (program, name) => (uniformNames(program).includes(name) ? { label: `<${name}>` } : null),
    getAttribLocation: (program, name) => attributeNames(program).indexOf(name),
    getExtension: name => ({
      label: name,
      COMPLETION_STATUS_KHR: 'COMPLETION_STATUS_KHR',
      TEXTURE_MAX_ANISOTROPY_EXT: 'TEXTURE_MAX_ANISOTROPY_EXT',
      loseContext() {},
    }),
    isContextLost: () => false,
    getError: () => 0,
    getParameter: () => 'fake',
    createBuffer: () => make('buffer'),
    createFramebuffer: () => make('framebuffer'),
    createTexture() {
      const texture = make('texture', { look: {}, sent: [] });
      textures.push(texture);
      return texture;
    },
    deleteTexture(texture) {
      if (texture) texture.isDeleted = true;
    },
    activeTexture(name) {
      unit = name;
    },
    bindTexture(_, texture) {
      bound[unit] = texture;
    },
    pixelStorei(name, value) {
      unpack[name] = value;
    },
    texParameteri(_, name, value) {
      bound[unit].look[name] = value;
    },
    texParameterf(_, name, value) {
      bound[unit].look[name] = value;
    },
    generateMipmap() {
      bound[unit].sent.push('mipmaps');
    },
  };
  for (const name of ['texImage2D', 'texSubImage2D', 'texStorage2D'])
    answers[name] = (...given) => {
      const isBitmap = given.some(x => x instanceof ImageBitmap); // the chip ignores both settings for these
      bound[unit].sent.push(
        [
          name,
          ...given.map(shown),
          isBitmap || name === 'texStorage2D' ? '' : `premultiply ${!!unpack.UNPACK_PREMULTIPLY_ALPHA_WEBGL}`,
          unpack.UNPACK_SKIP_ROWS ? `from row ${unpack.UNPACK_SKIP_ROWS}` : '',
        ].join(' '),
      );
    };
  const gl = new Proxy(
    { canvas },
    {
      get(target, name) {
        if (name in target) return target[name];
        if (name in BITS) return BITS[name];
        if (/^[A-Z0-9_]+$/.test(name)) return name;
        return (target[name] = (...given) => {
          calls.push(`${name}(${given.map(x => JSON.stringify(shown(x))).join(', ')})`);
          return answers[name]?.(...given);
        });
      },
    },
  );
  contexts.push({ kind, options, gl, canvas, calls, programs, textures });
  return gl;
}
const textOf = (program, type) => program.shaders.find(s => s.type === type).text;
const declared = (text, word) =>
  [...plainShader(text).matchAll(new RegExp(`\\b${word} (?:(?:lowp|mediump|highp) )?\\w+ ([^;(]+);`, 'g'))].flatMap(m =>
    m[1].split(','),
  );
const uniformNames = program =>
  (program.uniforms ||= [
    ...new Set(program.shaders.flatMap(s => declared(s.text, 'uniform').map(n => n.replace(/\[.*/, '')))),
  ].sort());
const attributeNames = program => declared(textOf(program, 'VERTEX_SHADER'), 'attribute');
/** { vertex, fragment } of a program, in the plain form */
export const textsOf = program => ({
  vertex: plainShader(textOf(program, 'VERTEX_SHADER')),
  fragment: plainShader(textOf(program, 'FRAGMENT_SHADER')),
});
/** Every texture that is still there: how it is read, and what was sent to it */
export const texturesOf = ({ textures }) =>
  textures.filter(t => !t.isDeleted && t.sent.length).map(t => [Object.entries(t.look).sort().join(' '), ...t.sent]);

/* ---------- a canvas with a pen ---------- */
/** All that was drawn on any canvas since the last forgetDrawing() */
export const drawing = [];
function fakePen(canvas) {
  const state = {
    canvas,
    measureText: text => ({ width: text.length * 52 + (text.charCodeAt(0) % 17) }),
    createLinearGradient: (...at) => fakeGradient('linear', at),
    createRadialGradient: (...at) => fakeGradient('radial', at),
    createImageData: (width, height) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
      label: 'pixels',
    }),
    getImageData(x, y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      // each part of a color runs its own way, and goes well past black and white: empty, full and half have to come up together in every mix
      for (let i = 0; i < data.length; i++)
        data[i] =
          128 + 260 * Math.sin(((i >> 2) % width) * 0.07 + (i & 3) * 2) * Math.cos((i >> 2) * 0.0031 * ((i & 3) + 1));
      return { width, height, data };
    },
    putImageData({ data }) {
      drawing.push(`putImageData ${hashOf(Buffer.from(data))}`);
    },
    getContextAttributes: () => ({}),
  };
  return new Proxy(state, {
    get(target, name) {
      if (name in target) return target[name];
      return (target[name] = (...given) => void drawing.push(`${name}(${given.map(shown).join()})`));
    },
    set(target, name, value) {
      target[name] = value;
      drawing.push(`${name}=${shown(value)}`);
      return true;
    },
  });
}
const fakeGradient = (kind, at) => {
  const gradient = { label: `${kind} ${at}` };
  gradient.addColorStop = (...stop) => (gradient.label += ' ' + stop);
  return gradient;
};

/* ---------- a page ---------- */
class ImageBitmap {
  constructor(width, height, name = 'bitmap') {
    Object.assign(this, { width, height, label: `${name} ${width}x${height}` });
  }
  close() {}
}
class Element {
  constructor(tag) {
    Object.assign(this, { tag, label: tag, style: {}, attributes: {}, isConnected: true, hidden: false });
    Object.assign(this, { clientWidth: 300, clientHeight: 420, offsetWidth: 300, offsetHeight: 420 });
    this.classList = { add() {}, remove() {}, contains: () => false, toggle() {} };
  }
  setAttribute() {}
  addEventListener() {}
  append(...children) {
    for (const c of children) c.parentNode = this;
  }
  remove() {
    this.parentNode = null;
  }
  closest() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
}
class Canvas extends Element {
  constructor() {
    super('canvas');
    Object.assign(this, { width: 300, height: 150 });
  }
  getContext(kind, options) {
    if (this.context) return this.context;
    return (this.context = kind === '2d' ? fakePen(this) : fakeWebGl(this, kind, options));
  }
}
/** Workers answer at once. answers: { 'file name': data => answer } */
const workerAnswers = {
  'picture-worker.js': ({ id, h = 1120, w = 840, strip }) => ({
    id,
    W: w,
    H: h,
    strips: Array.from({ length: Math.ceil(h / strip) }, (_, i) => new ImageBitmap(w, Math.min(strip, h - i * strip))),
  }),
  'card-prep-worker.js': ({ id, card, dots, soften }) => {
    const sheet = (name, w, h) => new ImageBitmap(w, h, name);
    if (soften) return { id, made: [156, 208, new Uint8Array(156 * 208 * 4).fill(7), 0.9, 0.8] };
    if (dots)
      return {
        id,
        made: { ink: sheet('ink', 1000 * dots, 1400 * dots), mask: sheet('mask', 720 * dots, 1008 * dots) },
      };
    const made = { art: sheet('art', 940, 1316), bg: sheet('bg', 200, 280), low: sheet('low', 200, 280), hi: null };
    if (card.cut) made.hi = sheet('hi', 500, 700);
    return { id, made };
  },
};
class Worker {
  constructor(address) {
    this.answer = workerAnswers[String(address).replace(/^.*\//, '')];
  }
  postMessage(data) {
    setImmediate(() => this.onmessage?.({ data: this.answer(data) }));
  }
  terminate() {}
}

/** Frames that somebody waits for. drawFrame(ms) gives them. */
let waiting = [];
export const drawFrame = ms => {
  const now = waiting;
  waiting = [];
  for (const [, draw] of now) draw(ms);
};
/** While this is on, frames come by themselves */
export const page = { runs: true, time: 1000, random: 0.3 };

/** Puts all of it where the game looks for it. Short waits are over at once, long ones never: nothing here waits for a clock. */
export function pretendPage() {
  const nothing = class {
    observe() {}
    disconnect() {}
  };
  let count = 0;
  class SeenSize extends nothing {
    constructor(tell) {
      super();
      this.tell = tell;
    }
    observe() {
      setImmediate(() => this.tell([{ contentRect: { width: 300, height: 378 } }]));
    }
  }
  Object.assign(globalThis, {
    window: globalThis,
    self: globalThis,
    document: {
      documentElement: new Element('html'),
      baseURI: 'http://game/',
      hidden: false,
      createElement: tag => (tag === 'canvas' ? new Canvas() : new Element(tag)),
      querySelector: () => null,
      addEventListener() {},
      removeEventListener() {},
      fonts: [],
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    devicePixelRatio: 2,
    ImageBitmap,
    HTMLCanvasElement: Canvas,
    OffscreenCanvas: Canvas,
    Worker,
    Path2D: class {
      constructor(path) {
        this.label = path;
      }
    },
    ResizeObserver: SeenSize,
    IntersectionObserver: nothing,
    MutationObserver: nothing,
    createImageBitmap: async (from, ...cut) => {
      const [width, height] = cut.length > 3 ? [cut[2], cut[3]] : [from.width || 840, from.height || 1120];
      return new ImageBitmap(width, height, from.name);
    },
    fetch: async address => ({ ok: true, blob: async () => ({ name: String(address).replace(/^.*\//, '') }) }),
    requestAnimationFrame(draw) {
      waiting.push([++count, draw]);
      if (page.runs) setImmediate(() => page.runs && drawFrame((page.time += 16)));
      return count;
    },
    cancelAnimationFrame(id) {
      waiting = waiting.filter(([n]) => n !== id);
    },
    setTimeout: (run, ms = 0) => (ms < 2000 ? setImmediate(run) : 0),
    clearTimeout: id => id && clearImmediate(id),
  });
  performance.now = () => page.time;
  Math.random = () => (page.random = (page.random * 16807 + 0.1234) % 1);
}
