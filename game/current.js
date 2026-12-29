// Every card and outfit the players own, as the engine wants it. What it is comes from the game's own data.js (which lies beside this file);
// here is only how it is printed: one short line where something is not as usual.
import { LIST, PRIZES, LOOKS } from './data.js';
const INK = { cobalt: '#4f7dff', tomato: '#ff5a36', pink: '#ff8cbe', leaf: '#2fbf6b', marigold: '#ffbe14', sky: '#8fc7ff', violet: '#a578ff' }, WON = '#dcec3a';
// what each kind of card is: thickness, depth of the picture, how far the window is sunk, metal of the print, paper grain. Then the foil on the picture and how strong it is: [strength, from this brightness on, relief, on her too 0..1]
const KIND = [
  { print: 'regular', body: [.010, .05, .022, 'lathe', 1], tune: [0, 1, .5, 0], word: 'Regular' },
  { print: 'rare', body: [.012, .055, .022, 'etch', 0], tune: [.32, .5, .6, .3], word: 'Rare' },
  { print: 'super', body: [.014, .085, 0, 'etch', 0], tune: [.8, .3, .7, .12], word: 'Super rare' },
  { print: 'full', body: [.010, .075, 0, 'etch', 0], tune: [.85, .32, .8, .7], word: 'Full art' },
  { print: 'legendary', body: [.018, .10, 0, 'etch', 0], tune: [1.05, .28, .8, .6], word: 'Legendary' },
  { print: 'gold', body: [.032, .05, .030, 'gold', 0], shape: 'plaque', foil: 'gold', tune: [.85, .26, .7, .1], core: [.95, .70, .22], word: 'Gold' },
  { print: 'baby', body: [.034, .045, .030, 'oil', 0], shape: 'pillow', tune: [.35, .45, .4, .1], foil: 'stars', core: [1, .62, .78], word: 'Baby' }, ,
  { print: 'ultra', body: [.020, .115, 0, 'oil', 0], shape: 'ears', tune: [1.15, .24, .6, .5], core: [.12, .11, .12], word: 'Ultra rare' },
  { print: 'mega', body: [.034, .10, 0, 'gold', 0], shape: 'crown', tune: [1.1, .3, 0, 0], core: [1, .78, .30], word: 'Mega rare' },
  ...[[.010, 'lathe', 'tag', [0, 1, .3, 0], 'etch', 'Regular'], [.012, 'etch', 'tag', [.9, .2, .5, .04], 'lathe', 'Rare'], [.013, 'etch', 'tag', [.75, .3, .6, .06], 'etch', 'Super rare'], [.017, 'etch', 'tag', [1, .26, .7, .1], 'etch', 'Legendary'], [.020, 'oil', 'ears', [1.15, .24, .6, .12], 'oil', 'Ultra rare'], [.032, 'gold', 'crown', [1.2, .22, .6, .12], 'stars', 'Mega rare']]
    .map(([t, m, shape, tune, foil, word], step) => ({ print: 'tag', body: [t, .08, 0, m, step ? 0 : .5], shape, tune, foil, word, step, hole: step > 4 ? .545 : step > 3 ? .505 : .622 }))
];
// ink, foil of the picture, and @ the point rings turn around
const STYLE = {
  oneflake: 'ice #6bc7ff', lanterns: 'leaf #6ba2ff', icecave: 'ice #6bc7ff', nighttrain: 'varnish #ffa26b', pawprints: 'stars #6ba2ff', greenhouse: 'etch #ffa26b',
  walk1: 'etch join #ffb98a', walk2: 'etch join #ffb98a', walk3: 'etch join #ffb98a', lastfirework: 'stars #6ba2ff', quiet: 'leaf *0.7 #ffa26b', sunflowers: 'leaf #ffc76b',
  neonrain: 'oil *0.75 #ffa26b', koi: 'lathe @.5,.62 #ffa26b', library: 'leaf *0.8 #ffa26b', yarn1: 'etch join #ff9d7a', yarn2: 'etch join #ff9d7a', yarn3: 'etch join #ff9d7a',
  w_tokyo: 'oil *0.65 #ffa26b', w_india: 'leaf #ffa26b', w_pyramids: 'leaf *0.65 #ffa26b', w_ramen: 'varnish #ffc76b', w_pizza: 'varnish #ffa26b', w_pixelpep: 'lathe @.65,.24 #6bc7ff',
  w_papercut: 'etch #ffa26b', w_woodblock: 'steel *0.6 #ffc76b', w_popart: 'lathe #ff7d6b', w_stitch: 'varnish #6ba2ff', w_watercolor: 'oil *0.3 #ffa26b', w_artdeco: 'leaf #ffc76b',
  w_neon: 'oil #6bffa2', w_noir: 'steel #d6d6de', w_monster: 'stars #6bc7ff', w_western: 'etch *0.7 #ffc76b', w_kungfu: 'etch *0.7 #ff7d6b', w_heist: 'stars #6bc7ff',
  w_clock: 'etch *0.7 #ffc76b', w_vampire: 'stars #7d6bff', w_starship: 'lathe @.9,.24 #6ba2ff', w_singing: 'varnish #ffc76b', northern: 'oil #6ba2ff', queen: 'ice *0.75 #6bc7ff',
  dragon: 'ice #6bc7ff', star: 'stars #6ba2ff', roof: 'lathe @.5,.2 #6ba2ff', midnight: 'leaf *0.8 #ffc76b', podium: 'leaf *0.7 #ffc76b', moon: 'lathe @.7,.35 #ffc76b',
  throne: 'leaf #ffc76b', w_cappadocia: 'etch *0.65 #ffa26b', w_star: 'stars #6ba2ff', w_moontarot: 'lathe @.66,.25 #6bc7ff', w_suntarot: 'lathe @.5,.24 *0.7 #ffc76b',
  w_magician: 'oil #ff6b7d', w_empress: 'leaf *0.7 #ffc76b', w_hermit: 'stars #6ba2ff', w_wheel: 'lathe @.5,.66 #ffc76b', w_strength: 'leaf *0.6 #ffc76b', w_world: 'oil #6ba2ff',
  t_summit: 'etch *0.65 #ffa26b', t_china: 'ice *0.55 #ffa26b', t_train: 'leaf *0.5 #ffc76b', trumpet: 'leaf #ffa26b', diner: 'oil *0.4 #ff7d6b', drivein: 'oil *0.45 #ffa26b',
  burger: 'stars *0.7 #ff7d6b', phoenix: 'leaf #ffa26b', portal: 'lathe @.5,.4 #6ba2ff', thunder: 'steel #6ba2ff', deepglow: 'ice #6bc7ff', arcade: 'stars #6b7dff', glass: 'ice #ffa26b',
  seasons: 'etch *0.6 #ffc76b', lizzy: 'stars #a9b4ff', jack: 'lathe #ffd87a @.5,.27', w_kitsune: 'oil *0.75 #6bc7ff', w_pegasus: 'stars *0.7 #ffa26b', w_kraken: 'etch #6becff',
  w_genie: 'oil *0.8 #ffc76b', w_forest: 'stars #ffc76b', w_unicorn: 'oil *0.42 #ecff6b', w_viking: 'etch #6bc7ff', w_sunyarn: 'lathe @.55,.45 #ffc76b', w_starlake: 'stars #6b7dff',
  t_light: 'lathe @.3,.32 #6ba2ff', t_speed: 'oil *0.6 #6bc7ff', t_stadium: 'stars #6b7dff', laurel: 'leaf *.5', baroque: 'leaf *.6', shadow: 'oil *.5', butterfly: 'oil *.7',
  icedragon: 'ice *.8', phoenixgown: 'leaf', racer: 'oil *.6', crystal: 'ice *.8', frostqueen: 'ice *.6', mermaid: 'ice *.8', pharaoh: 'leaf *.5', sun: 'leaf *.6', samurai: 'etch *.6',
  kimono: 'etch *.5', masquerade: 'stars'
};
// where the picture lies on the card: [left, top, width] in thousandths of the card; the second one is her cut-out. Not here: edge to edge
const PLACE = {
  angel: [[48,-22,884]], mitten: [[68,-84,884]], radiator: [[68,-213,884]], frost: [[48,-195,884]], cocoa: [[48,-62,884]], burrito: [[68,-91,884]], boot: [[68,-72,884]],
  icicle: [[68,-144,884]], soup: [[68,58,884]], general: [[48,-5,884]], birds: [[54,-21,884]], deep: [[48,-183,884]], sled: [[51,-135,884]], igloo: [[72,-117,884]], judge: [[52,-217,884]],
  fishing: [[72,-23,884]], globe: [[59,54,884]], sculptor: [[46,54,884]], skater: [[47,-88,884]], cable: [[72,54,884]], northern: [[0,-175,1000]], queen: [[0,-40,1000]],
  dragon: [[0,-9,1000]], star: [[0,0,1000]], ninja: [[40,-29,880],[-121,-264,1180]], bigair: [[52,60,880],[-31,-114,1042]], goalie: [[42,68,880],[-78,-114,1111]],
  yeti: [[42,-77,880],[-114,-322,1180]], avalanche: [[80,-49,880],[-45,-279,1173]], penguin: [[44,86,880],[-9,-58,982]], oneflake: [[0,-35,1000]], lanterns: [[0,-175,1000]],
  icecave: [[0,-90,1000]], nighttrain: [[0,0,1000]], pawprints: [[0,-75,1000]], greenhouse: [[0,-175,1000]], walk1: [[0,-80,1000]], walk2: [[0,-80,1000]], walk3: [[0,-80,1000]],
  g_skater: [[62,-77,850]], g_queen: [[88,-114,850]], g_sculptor: [[67,-142,850]], babynorthern: [[17,-272,955]], babymitten: [[178,46,690]], babysled: [[140,28,690]],
  babymoon: [[98,-58,799]], santa: [[48,-91,884]], unopened: [[48,-171,884]], snow: [[68,-54,884]], kitchen: [[62,-94,884]], stocking: [[72,-59,884]], fire: [[72,-17,884]],
  carol: [[44,-131,884]], roof: [[0,-148,1000]], paper: [[68,-48,884]], leftovers: [[48,-41,884]], returns: [[48,19,884]], tree: [[72,0,884]], resolution: [[44,-16,884]],
  midnight: [[0,0,1000]], cork: [[71,-5,880],[-33,-202,1093]], ribbons: [[70,6,880],[-76,-272,1180]], lastfirework: [[0,0,1000]], quiet: [[0,-175,1000]], g_midnight: [[62,29,850]],
  babygift: [[180,89,690]], babyyear: [[106,-101,742]], hall: [[48,-135,884]], sill: [[68,-213,884]], laundry: [[63,-156,884]], study: [[48,-120,884]], bath: [[50,19,884]],
  moving: [[48,58,884]], street: [[68,58,884]], bakery: [[49,-164,884]], bed: [[48,-159,884]], hallway: [[68,-120,884]], sofa: [[48,-92,884]], garden: [[48,-145,884]],
  fort: [[48,-176,884]], cloud: [[44,-43,884]], leaves: [[63,51,884]], tulips: [[50,-116,884]], birthday: [[69,34,884]], beach: [[44,-92,884]], stage: [[63,-158,884]], ship: [[44,-16,884]],
  balcony: [[44,-134,884]], podium: [[0,-175,1000]], moon: [[0,0,1000]], throne: [[0,-100,1000]], salmon: [[46,86,880],[-108,-92,1180]], disco: [[62,-28,880],[-4,-211,1013]],
  wizard: [[40,-7,880],[-138,-224,1178]], rocket: [[67,-21,880],[-71,-239,1162]], sunflowers: [[0,-59,1000]], neonrain: [[0,-51,1000]], koi: [[0,-42,1000]], library: [[0,0,1000]],
  yarn1: [[0,-80,1000]], yarn2: [[0,-80,1000]], yarn3: [[0,-80,1000]], g_throne: [[66,-144,850]], g_moon: [[62,-82,850]], g_ship: [[62,-96,850]], g_bakery: [[62,82,850]],
  trumpet: [[0,-198,1000]], diner: [[0,-95,1000]], drivein: [[0,-185,1000]], burger: [[0,-202,1000]], phoenix: [[0,-67,1000]], portal: [[0,-182,1000]], thunder: [[0,-55,1000]],
  deepglow: [[0,-34,1000]], arcade: [[0,0,1000]], glass: [[0,-115,1000]], seasons: [[0,-118,1000]], lizzy: [[36,120,928]], jack: [[36,120,928]], w_paris: [[68,-136,884]],
  w_holland: [[48,-135,884]], w_egg: [[48,58,884]], w_pancake: [[59,58,884]], w_taco: [[48,-38,884]], w_surfla: [[68,-98,884]], w_venice: [[72,-152,884]], w_santorini: [[72,-47,884]],
  w_boba: [[53,54,884]], w_sushi: [[50,-87,884]], w_sundae: [[72,54,884]], w_donut: [[44,-6,884]], w_cappadocia: [[0,0,1000]], w_tokyo: [[0,-102,1000]], w_india: [[0,-18,1000]],
  w_pyramids: [[0,-108,1000]], w_ramen: [[0,-133,1000]], w_pizza: [[0,0,1000]], w_star: [[0,0,1000]], w_moontarot: [[0,0,1000]], w_suntarot: [[0,0,1000]], w_magician: [[0,0,1000]],
  w_empress: [[0,0,1000]], w_hermit: [[0,0,1000]], w_wheel: [[0,0,1000]], w_strength: [[0,0,1000]], w_world: [[0,0,1000]], w_pixelpep: [[0,0,1000]], w_papercut: [[0,-23,1000]],
  w_woodblock: [[0,-7,1000]], w_popart: [[0,0,1000]], w_stitch: [[0,-28,1000]], w_watercolor: [[0,0,1000]], w_artdeco: [[0,-150,1000]], w_neon: [[0,0,1000]], w_noir: [[0,-8,1000]],
  w_monster: [[0,0,1000]], w_western: [[0,0,1000]], w_kungfu: [[0,0,1000]], w_heist: [[0,-150,1000]], w_clock: [[0,-62,1000]], w_vampire: [[0,-20,1000]], w_starship: [[0,-102,1000]],
  w_singing: [[0,-11,1000]], w_kitsune: [[0,-146,1000]], w_pegasus: [[0,-14,1000]], w_kraken: [[0,-203,1000]], w_genie: [[0,-10,1000]], w_forest: [[0,-207,1000]], w_unicorn: [[0,-73,1000]],
  w_viking: [[0,-67,1000]], w_sunyarn: [[0,-74,1000]], w_starlake: [[0,0,1000]], galaxy: [[-20,0,1040],[23,-105,930]], phoenixgown: [[-20,0,1040],[-6,-215,1017]],
  baroque: [[-20,0,1040],[84,59,808]], butterfly: [[-20,0,1040],[33,-88,922]], icedragon: [[-20,0,1040],[39,-39,892]], samurai: [[-20,0,1040],[49,-29,875]],
  gala: [[-20,0,1040],[38,-39,884]], pharaoh: [[-20,0,1040],[-1,-127,952]], mermaid: [[-20,0,1040],[46,-25,870]], frostqueen: [[-20,0,1040],[38,-53,888]],
  burgerhat: [[-20,0,1040],[58,-36,881]], kimono: [[-20,0,1040],[39,-35,878]], masquerade: [[-20,0,1040],[39,-8,860]], astronaut: [[-20,0,1040],[78,3,845]],
  witch: [[-20,0,1040],[59,-13,864]], hero: [[-20,0,1040],[19,-130,955]], bee: [[-20,0,1040],[25,-23,872]], pirate: [[-20,0,1040],[34,-10,862]], strawberry: [[-20,0,1040],[21,-43,887]],
  polar: [[-20,0,1040],[-6,-106,936]], ballerina: [[-20,0,1040],[56,-36,881]], cowgirl: [[-20,0,1040],[35,-43,887]], raincoat: [[-20,0,1040],[23,-62,902]],
  pyjamas: [[-20,0,1040],[7,-78,913]], detective: [[-20,0,1040],[1,-90,923]], bow: [[-20,0,1040],[-1,-98,930]], bandana: [[-20,0,1040],[46,-25,872]], knit: [[-20,0,1040],[34,-11,864]],
  t_quilt: [[44,24,884]], t_summit: [[0,0,1000]], t_light: [[0,0,1000]], t_breakfast: [[72,-113,884]], t_china: [[0,0,1000]], t_train: [[0,0,1000]], t_speed: [[0,-91,1000]],
  t_street: [[44,-23,884]], t_stadium: [[0,-143,1000]], trail: [[-20,0,1040],[34,-30,877]], knight: [[-20,0,1040],[39,-6,859]], empress: [[-20,0,1040],[59,-7,857]],
  sun: [[-20,0,1040],[38,-54,893]], crystal: [[-20,0,1040],[37,-38,881]], shadow: [[-20,0,1040],[85,36,825]], racer: [[-20,0,1040],[61,53,813]], laurel: [[-20,0,1040],[64,53,811]],
  north: [[-20,0,1040],[76,42,817]]
};
const all = [...LIST, ...PRIZES], count = {}; for (const c of LIST) if (c.n) count[c.pack] = Math.max(count[c.pack] || 0, c.n);
const parse = s => { const o = {}; for (const w of (s || '').split(' ')) if (w[0] === '#') o.ink = w; else if (w[0] === '@') o.at = w.slice(1).split(',').map(Number); else if (w[0] === '*') o.k = +w.slice(1); else if (w === 'join') o.join = true; else if (w) o.foil = w; return o; };
/** one thing as the engine wants it. line: the sentence under its name */
export function owned(id, line = '') {
  const t = all.find(c => c.id === id); if (!t) return null; const k = KIND[t.kind], s = parse(STYLE[id]), secret = t.kind === 6 || t.kind === 9;
  const place = PLACE[id] || [[0, 0, 1000]], ink = s.ink || (t.outfit ? INK[t.ink] : t.pack < 0 ? WON : INK[LOOKS[t.pack].ink]);
  return { id, kind: 'own', print: k.print, name: t.name, line, pack: t.pack, from: t.pack < 0 ? 'Won by playing' : LOOKS[t.pack].name, no: t.n ? `${t.n}/${count[t.pack]}` : secret ? 'Secret' : '', rank: k.word, step: k.step ?? 0, outfit: t.outfit, cut: t.outfit || t.art === 'f',
    ink, foil: s.foil || k.foil || 'etch', tune: s.k ? [k.tune[0] * s.k, k.tune[1] + .1, k.tune[2], k.tune[3]] : k.tune, at: s.at || [.5, .4], body: k.body, shape: k.shape || '', hole: k.hole, core: k.core, join: s.join, place, eyes: k.print === 'ultra' ? [0, (700 - 1096) / 1000, .206, .0824] : null };
}
export const OWNED = all.map(c => c.id);
