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
  oneflake: 'ice #8eabdb', lanterns: 'leaf #fba36e', icecave: 'ice #6bc7ff', nighttrain: 'varnish #e9a780', pawprints: 'stars #73a4f6', greenhouse: 'etch #edc37d',
  walk1: 'etch join #ffb98a', walk2: 'etch join #ffb98a', walk3: 'etch join #ffb98a', lastfirework: 'stars #f7c573', quiet: 'leaf *0.7 #efa67a', sunflowers: 'leaf #ffc76b',
  neonrain: 'oil *0.75 #77c4f2', koi: 'lathe @.66,.70 #ffa26b', library: 'leaf *0.8 #ffc76b', yarn1: 'etch join #ff9d7a', yarn2: 'etch join #ff9d7a', yarn3: 'etch join #ff9d7a',
  w_tokyo: 'oil *0.65 #ee7ba6', w_india: 'leaf #fea26b', w_pyramids: 'leaf *0.65 #ffa26b', w_ramen: 'varnish #ffa26b', w_pizza: 'varnish #ffa26b', w_pixelpep: 'lathe @.54,.77 #ffa26b',
  w_papercut: 'etch #ffc76b', w_woodblock: 'steel *0.6 #fe7e6c', w_popart: 'lathe #ffec6b', w_stitch: 'varnish #fca36e', w_watercolor: 'oil *0.3 #fe7d6b', w_artdeco: 'leaf #ffc76b',
  w_neon: 'oil #ff6bc7', w_noir: 'steel #cfa19a', w_monster: 'stars #eba77e', w_western: 'etch *0.7 #ffa26b', w_kungfu: 'etch *0.7 #ebc27e', w_heist: 'stars #df948a',
  w_clock: 'etch *0.7 #e9a780', w_vampire: 'stars #de8b95', w_starship: 'lathe @.73,.20 #ee8a7b', w_singing: 'varnish #f9c670', northern: 'oil #86a9e3', queen: 'ice *0.75 #87a9e2',
  dragon: 'ice #73a4f6', star: 'stars #818ee8', roof: 'lathe @.55,.55 #fca36d', midnight: 'leaf *0.8 #f1a578', podium: 'leaf *0.7 #ffa26b', moon: 'lathe @.84,.48 #d7ac92',
  throne: 'leaf #e9a780', w_cappadocia: 'etch *0.65 #ffa26b', w_star: 'stars #8591e5', w_moontarot: 'lathe @.70,.24 #9b92d7', w_suntarot: 'lathe @.26,.37 *0.7 #ffa26b',
  w_magician: 'oil #fcc66e', w_empress: 'leaf *0.7 #fda26c', w_hermit: 'stars #ddaa8c', w_wheel: 'lathe @.80,.06 #ffa26b', w_strength: 'leaf *0.6 #ffa26b', w_world: 'oil #e6c183',
  t_summit: 'etch *0.65 #77a5f2', t_china: 'ice *0.55 #e1aa89', t_train: 'leaf *0.5 #ea8c7f', trumpet: 'leaf #ffa26b', diner: 'oil *0.4 #e78f82', drivein: 'oil *0.45 #ff7d6b',
  burger: 'stars *0.7 #ff7d6b', phoenix: 'leaf #ffa26b', portal: 'lathe @.15,.24 #f3c476', thunder: 'steel #aa8bde', deepglow: 'ice #8cbfdd', arcade: 'stars #ff6bc7', glass: 'ice #f8a471',
  seasons: 'etch *0.6 #ef897a', lizzy: 'stars #a9b4ff', jack: 'lathe #ffd87a @.5,.27', w_kitsune: 'oil *0.75 #79c3f0', w_pegasus: 'stars *0.7 #eda77c', w_kraken: 'etch #d7ac92',
  w_genie: 'oil *0.8 #f1a578', w_forest: 'stars #cfd792', w_unicorn: 'oil *0.42 #7283f7', w_viking: 'etch #dfaa8a', w_sunyarn: 'lathe @.39,.42 #ffa26b', w_starlake: 'stars #eec37c',
  t_light: 'lathe @.48,.34 #f4c575', t_speed: 'oil *0.6 #ffc76b', t_stadium: 'stars #ea8c7f', laurel: 'leaf *.5', baroque: 'leaf *.6', shadow: 'oil *.5', butterfly: 'oil *.7',
  icedragon: 'ice *.8', phoenixgown: 'leaf', racer: 'oil *.6', crystal: 'ice *.8', frostqueen: 'ice *.6', mermaid: 'ice *.8', pharaoh: 'leaf *.5', sun: 'leaf *.6', samurai: 'etch *.6',
  kimono: 'etch *.5', masquerade: 'stars'
};
// where the picture lies on the card: [left, top, width] in thousandths of the card; the second one is her cut-out. Not here: edge to edge
const PLACE = {
  angel: [[48,-22,884]], mitten: [[68,52,884]], radiator: [[68,-213,884]], frost: [[48,-195,884]], cocoa: [[48,-62,884]], burrito: [[68,-91,884]], boot: [[68,-72,884]],
  icicle: [[68,-144,884]], soup: [[68,52,884]], general: [[48,-5,884]], birds: [[54,-21,884]], deep: [[48,-183,884]], sled: [[51,-135,884]], igloo: [[72,-117,884]], judge: [[52,-217,884]],
  fishing: [[72,-23,884]], globe: [[-25,0,1050]], sculptor: [[46,54,884]], skater: [[-25,0,1050]], cable: [[72,54,884]], northern: [[-25,0,1050]], queen: [[-25,0,1050]],
  dragon: [[-25,0,1050]], star: [[-25,0,1050]], ninja: [[-25,0,1050]], bigair: [[-25,0,1050]], goalie: [[-25,0,1050]],
  yeti: [[-25,0,1050]], avalanche: [[-25,0,1050]], penguin: [[-25,0,1050]], oneflake: [[-25,0,1050]], lanterns: [[-25,0,1050]],
  icecave: [[-25,0,1050]], nighttrain: [[-25,0,1050]], pawprints: [[-25,0,1050]], greenhouse: [[-25,0,1050]], walk1: [[0,-80,1000]], walk2: [[0,-80,1000]], walk3: [[0,-80,1000]],
  g_skater: [[-25,0,1050]], g_queen: [[-25,0,1050]], g_sculptor: [[-25,0,1050]], babynorthern: [[17,-272,955]], babymitten: [[178,46,690]], babysled: [[140,28,690]],
  babymoon: [[98,-58,799]], santa: [[48,-91,884]], unopened: [[48,-171,884]], snow: [[68,-54,884]], kitchen: [[62,-94,884]], stocking: [[72,-59,884]], fire: [[72,-17,884]],
  carol: [[44,-131,884]], roof: [[-25,0,1050]], paper: [[68,-48,884]], leftovers: [[48,-41,884]], returns: [[48,19,884]], tree: [[72,0,884]], resolution: [[44,-16,884]],
  midnight: [[-25,0,1050]], cork: [[-25,0,1050]], ribbons: [[-25,0,1050]], lastfirework: [[-25,0,1050]], quiet: [[-25,0,1050]], g_midnight: [[-25,0,1050]],
  babygift: [[180,89,690]], babyyear: [[106,-101,742]], hall: [[48,-135,884]], sill: [[68,-213,884]], laundry: [[63,-156,884]], study: [[48,-120,884]], bath: [[50,19,884]],
  moving: [[48,58,884]], street: [[68,58,884]], bakery: [[49,-164,884]], bed: [[48,-159,884]], hallway: [[68,-120,884]], sofa: [[48,-92,884]], garden: [[48,-145,884]],
  fort: [[48,-176,884]], cloud: [[44,-43,884]], leaves: [[63,51,884]], tulips: [[50,-116,884]], birthday: [[69,34,884]], beach: [[44,-92,884]], stage: [[63,-158,884]], ship: [[44,-16,884]],
  balcony: [[44,-134,884]], podium: [[-25,0,1050]], moon: [[-25,0,1050]], throne: [[-25,0,1050]], salmon: [[-25,0,1050]], disco: [[-25,0,1050]],
  wizard: [[-25,0,1050]], rocket: [[-25,0,1050]], sunflowers: [[-25,0,1050]], neonrain: [[-25,0,1050]], koi: [[-25,0,1050]], library: [[-25,0,1050]],
  yarn1: [[0,-80,1000]], yarn2: [[0,-80,1000]], yarn3: [[0,-80,1000]], g_throne: [[-25,0,1050]], g_moon: [[-25,0,1050]], g_ship: [[-25,0,1050]], g_bakery: [[-25,0,1050]],
  trumpet: [[-25,0,1050]], diner: [[-25,0,1050]], drivein: [[-25,0,1050]], burger: [[0,-202,1000]], phoenix: [[-25,0,1050]], portal: [[-25,0,1050]], thunder: [[-25,0,1050]],
  deepglow: [[-25,0,1050]], arcade: [[-25,0,1050]], glass: [[-25,0,1050]], seasons: [[-25,0,1050]], lizzy: [[36,120,928]], jack: [[36,120,928]], w_paris: [[68,-136,884]],
  w_holland: [[48,-135,884]], w_egg: [[48,58,884]], w_pancake: [[59,58,884]], w_taco: [[48,-38,884]], w_surfla: [[68,-98,884]], w_venice: [[72,-152,884]], w_santorini: [[72,-47,884]],
  w_boba: [[53,54,884]], w_sushi: [[50,-87,884]], w_sundae: [[72,54,884]], w_donut: [[44,-6,884]], w_cappadocia: [[-25,0,1050]], w_tokyo: [[-25,0,1050]], w_india: [[-25,0,1050]],
  w_pyramids: [[-25,0,1050]], w_ramen: [[-25,0,1050]], w_pizza: [[-25,0,1050]], w_star: [[-25,0,1050]], w_moontarot: [[-25,0,1050]], w_suntarot: [[-25,0,1050]], w_magician: [[-25,0,1050]],
  w_empress: [[-25,0,1050]], w_hermit: [[-25,0,1050]], w_wheel: [[-25,0,1050]], w_strength: [[-25,0,1050]], w_world: [[-25,0,1050]], w_pixelpep: [[-25,0,1050]], w_papercut: [[-25,0,1050]],
  w_woodblock: [[-25,0,1050]], w_popart: [[-25,0,1050]], w_stitch: [[-25,0,1050]], w_watercolor: [[-25,0,1050]], w_artdeco: [[-25,0,1050]], w_neon: [[-25,0,1050]], w_noir: [[-25,0,1050]],
  w_monster: [[-25,0,1050]], w_western: [[-25,0,1050]], w_kungfu: [[-25,0,1050]], w_heist: [[-25,0,1050]], w_clock: [[-25,0,1050]], w_vampire: [[-25,0,1050]], w_starship: [[-25,0,1050]],
  w_singing: [[-25,0,1050]], w_kitsune: [[-25,0,1050]], w_pegasus: [[-25,0,1050]], w_kraken: [[-25,0,1050]], w_genie: [[-25,0,1050]], w_forest: [[-25,0,1050]], w_unicorn: [[-25,0,1050]],
  w_viking: [[-25,0,1050]], w_sunyarn: [[-25,0,1050]], w_starlake: [[-25,0,1050]], galaxy: [[-20,0,1040],[23,-105,930]], phoenixgown: [[-20,0,1040],[-6,-215,1017]],
  baroque: [[-20,0,1040],[84,59,808]], butterfly: [[-20,0,1040],[33,-88,922]], icedragon: [[-20,0,1040],[39,-39,892]], samurai: [[-20,0,1040],[49,-29,875]],
  gala: [[-20,0,1040],[38,-39,884]], pharaoh: [[-20,0,1040],[-1,-127,952]], mermaid: [[-20,0,1040],[46,-25,870]], frostqueen: [[-20,0,1040],[38,-53,888]],
  burgerhat: [[-20,0,1040],[58,-36,881]], kimono: [[-20,0,1040],[39,-35,878]], masquerade: [[-20,0,1040],[39,-8,860]], astronaut: [[-20,0,1040],[78,3,845]],
  witch: [[-20,0,1040],[59,-13,864]], hero: [[-20,0,1040],[19,-130,955]], bee: [[-20,0,1040],[25,-23,872]], pirate: [[-20,0,1040],[34,-10,862]], strawberry: [[-20,0,1040],[21,-43,887]],
  polar: [[-20,0,1040],[-6,-106,936]], ballerina: [[-20,0,1040],[56,-36,881]], cowgirl: [[-20,0,1040],[35,-43,887]], raincoat: [[-20,0,1040],[23,-62,902]],
  pyjamas: [[-20,0,1040],[7,-78,913]], detective: [[-20,0,1040],[1,-90,923]], bow: [[-20,0,1040],[-1,-98,930]], bandana: [[-20,0,1040],[46,-25,872]], knit: [[-20,0,1040],[34,-11,864]],
  t_quilt: [[44,24,884]], t_summit: [[-25,0,1050]], t_light: [[-25,0,1050]], t_breakfast: [[72,-113,884]], t_china: [[-25,0,1050]], t_train: [[-25,0,1050]], t_speed: [[-25,0,1050]],
  t_street: [[44,-23,884]], t_stadium: [[-25,0,1050]], trail: [[-20,0,1040],[34,-30,877]], knight: [[-20,0,1040],[39,-6,859]], empress: [[-20,0,1040],[59,-7,857]],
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
    ink, foil: s.foil || k.foil || 'etch', tune: s.k ? [k.tune[0] * s.k, k.tune[1] + .1, k.tune[2], k.tune[3]] : k.tune, at: s.at || [.5, .4], body: k.body, shape: k.shape || '', hole: k.hole, core: k.core, join: s.join, place, eyes: null };
}
export const OWNED = all.map(c => c.id);
