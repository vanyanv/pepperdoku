// What the graphics chip gets to see, kept as fingerprints: the text of every shader the game can build, every call of a frame with its numbers, how each
// texture is filled and read, and every stroke of the printed cards. No browser: fake-graphics.mjs plays the chip and the page.
// node tests/golden-graphics.mjs            compare with golden-graphics.json
// node tests/golden-graphics.mjs --dump DIR write all texts and calls there, to compare two versions of the code with diff
//
// Comments and white space in a shader may change, everything else counts. If this fails after code was only moved or tidied, the code is wrong, never
// the fingerprint. New cards and outfits add lines, and only whoever changes a look on purpose changes one: node tests/golden-graphics.mjs --record
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { contexts, drawFrame, drawing, hashOf, page, pretendPage, textsOf, texturesOf } from './lib/fake-graphics.mjs';
pretendPage();

const { mountOwned } = await import('../game/graphics/owned-card.js'),
  { ahead, mountOutfit } = await import('../game/graphics/outfit-stage.js'),
  { live, ready } = await import('../game/graphics/poster-light.js'),
  { printCard } = await import('../game/graphics/card-print.js'),
  { makeLayers } = await import('../game/graphics/card-layers.js'),
  { softenOutfit } = await import('../game/graphics/outfit-glow.js'),
  { stage } = await import('../game/screens/packs/opening/pack-model.js'),
  { PRINTED_IDS: OWNED, paintedCard: owned } = await import('../game/rules/printed-cards.js'),
  { LIST, PRIZES, JUST_PEPPER: PLAIN, pieceById: item } = await import('../game/rules/piece-catalog.js');

const STORE = new URL('golden-graphics.json', import.meta.url),
  mode = process.argv[2],
  found = {},
  texts = {};
/** Keeps a fingerprint under a name; --dump writes what it was made of */
const keep = (group, name, text) => {
  (found[group] ||= {})[name] = hashOf(text);
  texts[`${group} ${name}`] = text;
};
const wait = async (turns = 1) => {
  for (let i = 0; i < turns; i++) await new Promise(r => setImmediate(r));
};
/** Objects are numbered as they come up in these calls, so it does not matter how many were made before */
const renumbered = calls => {
  const names = new Map();
  return calls.join('\n').replace(/"(program|texture|buffer|framebuffer|shader)(\d+)"/g, (whole, type) => {
    if (!names.has(whole)) names.set(whole, `"${type} ${names.size}"`);
    return names.get(whole);
  });
};
const callsDuring = (context, work) => {
  const from = context.calls.length;
  work();
  return renumbered(context.calls.slice(from));
};
const programOf = (context, calls = context.calls) => {
  const label = calls.findLast(c => c.startsWith('useProgram(')).match(/"(\w+)"/)[1];
  return context.programs.find(p => p.label === label);
};
const keepShader = (name, program) => {
  const { vertex, fragment } = textsOf(program);
  keep('shaders', name, vertex + '\n\n' + fragment);
};

/* ---------- cards: made on the phone, and printed ahead ---------- */
const canvas = () => document.createElement('canvas');
async function keepCard(id) {
  const m = mountOwned(canvas(), id, { lines: { [id]: 'A line about her.' } });
  if (!(await m.ready)) throw Error(id + ' is not ready');
  const [cards] = contexts,
    film = {
      videoWidth: 720,
      videoHeight: 1280,
      width: 720,
      height: 1280,
      readyState: 4,
      currentTime: 1,
      label: 'film',
    };
  m.size(300, 420, 2);
  m.render((page.time += 16)); // asks for the program with what lives in this card
  m.render((page.time += 16));
  keepShader('card ' + id, programOf(cards));
  m.set(0.3, -0.2);
  keep(
    'frames',
    'card ' + id,
    callsDuring(cards, () => m.draw()),
  );
  m.set(-0.4, 0.5, 1);
  m.light(0.1, 0.2);
  keep(
    'frames',
    'card, back ' + id,
    callsDuring(cards, () => m.draw()),
  );
  if (['soup', 'phoenix', 'samurai', 'sin_queen', 'angel'].includes(id)) {
    keep('textures', 'card ' + id, JSON.stringify(texturesOf(cards), null, 1));
    m.set(0, 0);
    m.press(0.4, 0.6, true);
    m.tilt(0.5, -0.5);
    const calls = [];
    for (let i = 0; i < 12; i++) {
      if (i === 4) m.film(film, 0.4);
      if (i === 8) m.flip();
      calls.push(callsDuring(cards, () => m.render((page.time += 16))));
    }
    keep('frames', 'card in the hand ' + id, calls.join('\n\n'));
  }
  m.dispose();
}
const all = [PLAIN, ...LIST, ...PRIZES];
for (const id of OWNED) {
  page.time = 1000;
  page.random = 0.3;
  await keepCard(id);
}
const [cardContext] = contexts;
for (const [i, p] of cardContext.programs.slice(1, 4).entries()) keepShader('making a card, step ' + (i + 1), p);

/* ---------- an outfit in its place ---------- */
for (const { id, outfit } of all) {
  if (!outfit) continue;
  page.time = 1000;
  page.random = 0.3;
  const pics = ahead(id);
  if (!pics.stage) throw Error(id + ' has no place');
  const m = mountOutfit(canvas(), id, { pics }),
    context = contexts.at(-1);
  if (!(await m.ready)) throw Error(id + ' is not ready');
  m.size(390, 600, 2);
  keepShader('outfit ' + id, context.programs[0]);
  const calls = [callsDuring(context, () => m.render((page.time += 16)))];
  m.press(0.3, 0.3, true);
  m.tilt(0.4, 0.2);
  m.burst();
  m.reveal(0.5);
  for (let i = 0; i < 3; i++) calls.push(callsDuring(context, () => m.render((page.time += 16))));
  keep('frames', 'outfit ' + id, calls.join('\n\n'));
  keep('textures', 'outfit ' + id, JSON.stringify(texturesOf(context), null, 1));
  m.dispose();
}

/* ---------- light on the poster in the wardrobe ---------- */
{
  const before = contexts.length;
  for (const t of all.filter(t => t.world)) {
    page.time = 1000;
    page.runs = true;
    const host = document.createElement('div'),
      m = live(host, t);
    await m.first;
    page.runs = false;
    await wait(3);
    const context = contexts.at(-1);
    keepShader('poster ' + t.id, programOf(context));
    m.tilt(0.3, 0.1);
    const calls = [];
    for (let i = 0; i < 3; i++) calls.push(callsDuring(context, () => drawFrame((page.time += 80))));
    keep('frames', 'poster ' + t.id, calls.join('\n\n'));
    if (t.id === 'samurai' || t.id === 'galaxy')
      keep('textures', 'poster ' + t.id, JSON.stringify(texturesOf(context).slice(-2), null, 1));
    m.stop();
  }
  if (contexts.length !== before + 1) throw Error('the posters share one context');
  page.runs = true;
  const soft = contexts.at(-1).programs.find(p => /uniform vec4 h;/.test(textsOf(p).fragment));
  keepShader('poster, soft light', soft);
  await ready(item('samurai'), [], [], () => true, null);
}

/* ---------- a pack ---------- */
{
  page.time = 1000;
  page.random = 0.3;
  drawing.length = 0;
  const pack = await stage(canvas(), { dots: () => 2 }),
    context = contexts.at(-1);
  keep('strokes', 'little shapes of the opening', drawing.join('\n'));
  await pack.dress(new ImageBitmap(700, 1100, 'front'), new ImageBitmap(700, 1100, 'rear'));
  pack.size(390, 844);
  keepShader('pack, the bag', context.programs[0]);
  keepShader('pack, what flies', context.programs[1]);
  keep('textures', 'pack', JSON.stringify(texturesOf(context), null, 1));
  const bag = {
    x: 195,
    y: 400,
    w: 240,
    h: 380,
    rx: 0.1,
    ry: 0.4,
    rz: 0.02,
    front: 0.4,
    dir: 1,
    open: 0.5,
    hot: 0.6,
    ink: [1, 0.9, 0.4],
  };
  const calls = [];
  for (const k of ['solid', 'dot', 'spark', 'flake', 'paw', 'ring', 'heart', 'star', 'beam', 'curl', 'tri', 'coin'])
    pack.burst(k, 100, 100, 3, 200, { g: 300, sz: 20, flip: 2 });
  pack.bit('beam', 50, 50, { tilt: 0.4, sw: 20, grow: 2 });
  for (let i = 0; i < 5; i++)
    calls.push(
      callsDuring(context, () => {
        pack.begin();
        pack.sack({ ...bag, half: i > 2, stripA: i > 3 ? 0 : 1 - i / 4, fly: i ? [20, 30, 0.2, 1] : undefined }, i);
        pack.flat(() => {
          pack.put('paw', 20, 30, 40, 50, 0.3, [1, 1, 1], 0.9, 0);
          pack.run(0.05);
        });
      }),
    );
  keep('frames', 'pack', calls.join('\n\n'));
}

/* ---------- the print on a card, and what is counted for it ---------- */
const strokes = async (name, work) => {
  drawing.length = 0;
  const made = await work();
  keep('strokes', name, drawing.join('\n') + '\n' + JSON.stringify(made));
};
for (const id of OWNED) {
  const c = owned(id, 'Two lines about her, so that the story has to be broken somewhere.');
  if (c) await strokes('print ' + id, () => printCard(c, 0.84) && 0);
}
for (const shape of ['', 'pillow', 'ears', 'plaque', 'crown', 'tag'])
  await strokes('print of the back ' + shape, () => printCard({ print: 'back', shape }, 0.8) && 0);
for (const id of ['soup', 'samurai', 'bow', 'deepglow'])
  await strokes('layers ' + id, () =>
    makeLayers(owned(id, ''), 'large/', 'depth/', async () => {}).then(m =>
      Object.entries(m).map(([name, sheet]) => [name, sheet?.width, sheet?.height]),
    ),
  );
await strokes('soft light around an outfit', async () => {
  const [w, h, dots, low, wide] = await softenOutfit(new ImageBitmap(600, 800), async () => {});
  return [w, h, hashOf(dots), low, wide];
});

/* ---------- compare ---------- */
if (mode === '--dump') {
  mkdirSync(process.argv[3], { recursive: true });
  for (const [name, text] of Object.entries(texts))
    writeFileSync(
      `${process.argv[3]}/${name.replace(/[^\w ,-]/g, '_')}.txt`,
      text.replace(/([;{}])(?=\S)/g, '$1\n') + '\n',
    );
} else if (mode === '--record') writeFileSync(STORE, JSON.stringify(found, null, 1) + '\n');
const stored = JSON.parse(readFileSync(STORE, 'utf8'));
let bad = 0;
for (const group of Object.keys(stored)) {
  const names = [...new Set([...Object.keys(stored[group]), ...Object.keys(found[group] || {})])],
    wrong = names.filter(n => stored[group][n] !== found[group]?.[n]);
  if (wrong.length) bad++;
  console.log(
    wrong.length ? 'FAIL' : 'ok  ',
    `${group}: ${names.length} as they were`,
    wrong.length ? `but for ${wrong.length}: ${wrong.slice(0, 8).join(', ')}` : '',
  );
}
process.exit(bad ? 1 : 0);
