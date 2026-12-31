
/** Packs that came later, each printed by a tool of its own (tools/nine.py). Everything new goes at the end of this list, nothing into ITEMS any more: packs.js finds things by their place. */
const MORE = [
  ["l9_storm","Walked the lightning",7,4,0,"v"],
  ["l9_temple","They built it for her",7,4,0,"v"],
  ["l9_ronin","One leaf, two halves",7,4,0,"v"],
  ["l9_whale","Captain of the last whale",7,4,0,"v"],
  ["l9_moon","She stole the moon",7,4,0,"v"],
  ["l9_deep","Something looked back",7,4,0,"v"],
  ["l9_racer","Never late for dinner",7,4,0,"v"],
  ["l9_garden","The hill that purrs",7,4,0,"v"],
  ["l9_ninth","The one she kept",7,8,0,"v"],
  ["l9_goblet","Still life, briefly",7,0,0,"d"],
  ["l9_bedside","Plenty of room",7,0,0,"d"],
  ["l9_liquid","Mostly liquid",7,1,0,"d"],
  ["l9_vacuum","It came from the closet",7,1,0,"d"],
  ["l9_works","How she works",7,0,0,"d"],
  ["l9_biscuits","Making biscuits",7,0,0,"d"],
  ["l9_everywhere","We looked everywhere",7,1,0,"d"],
  ["l9_meeting","Can everyone see me?",7,0,0,"d"],
  ["l9_starving","Not fed in an hour",7,1,0,"d"],
  ["l9_can","She heard the can",7,0,0,"d"],
  ["l9_honey","The honey is free",7,1,0,"d"],
  ["l9_snail","Knight versus snail",7,1,0,"d"],
  ["l9_bird","She caught the tail end",7,1,0,"d"],
  ["l9_belly","The belly lesson",7,1,0,"d"],
  ["l9_dot","The red dot, finally",7,1,0,"d"],
  ["l9_edge","The edge of the map",7,1,0,"d"],
  ["l9_wolf","The wolf’s side of it",7,1,0,"d"],
  ["l9_peak","The saint of the peak",7,1,0,"d"],
  ["l9_fish1","Fish night, part one",7,1,0,"d"],
  ["l9_fish2","Fish night, part two",7,1,0,"d"],
  ["l9_fish3","Fish night, part three",7,1,0,"d"],
  ["l9_box","If she fits",7,0,0,"d"],
  ["l9_sunspot","The warm spot",7,0,0,"d"],
  ["l9_door","In or out",7,0,0,"d"],
  ["l9_sink","Room for one",7,0,0,"d"],
  ["l9_fridge","The light was on",7,0,0,"d"],
  ["l9_zoom","Three in the morning",7,0,0,"d"],
  ["l9_laundry","Fresh laundry",7,0,0,"d"],
  ["l9_birdtv","Window television",7,0,0,"d"],
  ["l9_lap","You live here now",7,0,0,"d"],
  ["l9_tail","Almost had it",7,0,0,"d"],
  ["l9_rain","She was not told",7,0,0,"d"],
  ["l9_glass","Better from yours",7,0,0,"d"],
  ["l9_vet","You spelled it",7,0,0,"d"],
  ["l9_yarn","Found the end",7,0,0,"d"],
  ["l9_keys","Working from home",7,0,0,"d"],
  ["l9_plant","The plant did it",7,0,0,"d"],
  ["l9_curtain","Up was the easy part",7,0,0,"d"],
  ["l9_bath","You went in on purpose",7,0,0,"d"],
  ["l9_shoe","Smells like you",7,0,0,"d"],
  ["l9_piano","Opus one, four paws",7,0,0,"d"],
  ["l9_roll","The whole roll",7,0,0,"d"],
  ["l9_fly","There is a fly",7,0,0,"d"],
  ["l9_sock","One of two",7,0,0,"d"],
  ["l9_corner","Behind you",7,0,0,"d"],
  ["l9_butter","Softened butter",7,0,0,"d"],
  ["l9_printer","It stuck its tongue out",7,0,0,"d"],
  ["l9_blanket","Something moved",7,0,0,"d"],
  ["l9_stairs","First one down",7,0,0,"d"],
  ["w9_storm","Storm warden",7,15,0,"marigold"],
  ["w9_glass","Cathedral armor",7,14,0,"cobalt"],
  ["w9_koi","Koi pond robe",7,12,0,"tomato"],
  ["w9_moon","Moon thief",7,12,0,"leaf"],
  ["w9_diver","Leviathan diver",7,13,0,"pink"],
  ["w9_mech","Turbo mech",7,14,0,"marigold"],
  ["w9_garden","Gown that grows",7,12,0,"cobalt"],
  ["w9_clock","Clockwork gown",7,13,0,"pink"],
  ["sin_jar","Caught",8,0,0,"d"],
  ["sin_vase","It fell",8,0,0,"d"],
  ["sin_night","Are you awake?",8,0,0,"d"],
  ["sin_twice","Dinner, twice",8,0,0,"d"],
  ["sin_chair","Your old seat",8,0,0,"d"],
  ["sin_roll","It was a long one",8,0,0,"d"],
  ["sin_bribe","For your trouble",8,0,0,"d"],
  ["sin_curtain","Nobody is here",8,0,0,"d"],
  ["sin_sock","No longer a pair",8,0,0,"d"],
  ["sin_box","The box won",8,0,0,"d"],
  ["sin_piggy","Just borrowing",8,0,0,"d"],
  ["sin_climb","Halfway up",8,0,0,"d"],
  ["sin_cake","The cake is fine",8,0,0,"d"],
  ["sin_water","Yours tastes better",8,0,0,"d"],
  ["sin_stash","Her savings",8,0,0,"d"],
  ["sin_carrier","Not today",8,0,0,"d"],
  ["sin_scarf","Almost a scarf",8,0,0,"d"],
  ["sin_fishbowl","Just friends",8,0,0,"d"],
  ["sin_bath","Somebody will pay",8,0,0,"d"],
  ["sin_chess","Checkmate",8,0,0,"d"],
  ["sin_nip","It is not hers",8,0,0,"d"],
  ["sin_hat","Best seat in town",8,0,0,"d"],
  ["sin_laundry","Still warm",8,0,0,"d"],
  ["sin_piano","Night concert",8,0,0,"d"],
  ["sin_roses","A few roses",8,0,0,"d"],
  ["sin_laptop","She sent it",8,0,0,"d"],
  ["sin_butter","Butter? What butter?",8,0,0,"d"],
  ["sin_blinds","She knows",8,0,0,"d"],
  ["sin_sausage","Just leaving",8,0,0,"d"],
  ["sin_dogbed","Big enough",8,0,0,"d"],
  ["sin_envy","That should be hers",8,1,0,"d"],
  ["sin_sloth","Maybe tomorrow",8,1,0,"d"],
  ["sin_slot","Three fish",8,1,0,"d"],
  ["sin_getaway","Drive",8,1,0,"d"],
  ["sin_poker","Bad poker face",8,1,0,"d"],
  ["sin_casino","All in",8,2,0,"d"],
  ["sin_gluttony","One more shrimp",8,2,0,"d"],
  ["sin_pride","Best in every mirror",8,2,0,"d"],
  ["sin_heist","One whisker too many",8,2,0,"d"],
  ["sin_boss","A small favor",8,2,0,"d"],
  ["sin_catnip","Just one sniff",8,3,0,"d"],
  ["sin_fallen","Nobody pushed her",8,3,0,"d"],
  ["sin_house","The house always wins",8,3,0,"d"],
  ["sin_apple","She had one job",8,3,0,"d"],
  ["sin_greed","Hers. All of it.",8,4,0,"d"],
  ["sin_wrath","The bowl is empty",8,4,0,"d"],
  ["sin_throne","She took the throne",8,8,0,"v"],
  ["sin_wheel","Catch the ball",8,4,0,"v"],
  ["sin_dream","It was one leaf",8,4,0,"v"],
  ["sin_gold","Worth it",8,5,0,"d"],
  ["sin_baby","Her very first",8,6,0,"d"],
  ["sin_roller","The high roller",8,12,0,"leaf"],
  ["sin_devil","Little devil",8,13,0,"marigold"],
  ["sin_halo","Perfectly innocent",8,13,0,"cobalt"],
  ["sin_queen","Queen of hearts",8,14,0,"pink"],
];

/** The pack each thing is in today, by the pack it came out in: Christmas and The Day After went into Snowed In, World Tour into Make Believe, and Deluxe was shared out. A place in PACKS. */
const HOME = [0, 0, 0, 3, 3, 6, 6, 7, 8], MOVED = { seasons: 0, disco: 6, wizard: 6, rocket: 6, neonrain: 6, portal: 6, arcade: 6, astronaut: 6, kimono: 6, samurai: 6, pharaoh: 6, mermaid: 6, pirate: 6, cowgirl: 6 }, FAMILY = 9;
/** How rare a thing is today, a place in RUNGS of packs.js. kind only says what a card is made of. */
const rungOf = (kind, art) => kind > 9 ? 8 : kind === 6 || kind === 9 ? 7 : art === 'v' ? 6 : kind === 5 || kind === 8 ? 5 : kind;
const card = ([id, name, first, kind, fx, art, by, world = 0, glow]) => ({ id, name, first, pack: first < 0 ? first : rungOf(kind, art) === 7 ? FAMILY : MOVED[id] ?? HOME[first], kind, rung: rungOf(kind, art), fx, by: by || undefined, world, glow, place: !!world || kind > 9 && /^(w9|sin)_/.test(id), outfit: kind > 9, ...(kind > 9 ? { ink: art, r: [0, 1, 2, 4, 8, 9][kind - 10] } : { art, r: kind }) });
/** Everything that hides in a pack, in the order packs.js counts on. */
export const LIST = [...ITEMS, ...MORE].map(card);
/** Won by playing: never in a pack, never for treats or stars. */
export const PRIZES = EARNED.map(card), WINNABLE = false; // WINNABLE: true once playing brings them. Until then they have no page to share: run site/og.mjs after changing it
/** Pepper as she is. Always there. */
export const PLAIN = { id: 'none', name: 'Just Pepper', pack: -1, kind: -1, r: 0, outfit: true, ink: 'tomato' };
const ALL = new Map([PLAIN, ...LIST, ...PRIZES].map(c => [c.id, c]));
export const item = id => ALL.get(id);
/** The same as rows. Card: id, name, pack, rarity (0 to 9). Outfit: id, name, rarity, ink, pack. */
export const CARDS = LIST.filter(c => !c.outfit).map(c => [c.id, c.name, c.pack, c.r]), OUTFITS = [PLAIN, ...LIST, ...PRIZES].filter(c => c.outfit).map(c => [c.id, c.name, c.r, c.ink, c.pack]);
/** Lizzy, Jack and the Baby Peppers: they are in every pack. A shared link says that somebody found one, and not which. */
export const kin = c => c.rung === 7;
{ const n = {}; for (const c of LIST) if (!c.outfit) c.n = n[c.pack] = (n[c.pack] || 0) + 1; }
/** How a pack looks, in the order of PACKS in packs.js. Prices, seasons and odds are over there. */
export const LOOKS = [
  { name: 'Snowed In', file: 'snow', ink: 'cobalt', when: 'Snow, Christmas and the day after', does: 'Crack the ice' },
  { name: 'Christmas', file: 'xmas', ink: 'tomato' }, // no longer opened: its cards are in Snowed In
  { name: 'The Day After', file: 'after', ink: 'pink' }, // the same
  { name: 'Classic', file: 'classic', ink: 'leaf', when: 'All the trouble at home', does: 'Claw it open' },
  { name: 'Deluxe', file: 'deluxe', ink: 'marigold' }, // its cards are in Classic and Make Believe
  { name: 'World Tour', file: 'tour', ink: 'sky' }, // its cards are in Make Believe
  { name: 'Make Believe', file: 'dream', ink: 'violet', when: 'Dreams and far places', does: 'Draw the star' },
  { name: 'Nine Lives', file: 'nine', ink: 'violet', when: 'Nine lives, eight movies', does: 'Wake the eyes', heard: true /* its films have sound: l/<id>.mp3 */ },
  { name: 'The Sin Pack', file: 'sin', ink: 'leaf', when: 'Seven sins, three movies', does: 'Make it rain', heard: true },
  { name: 'Family', file: 'family', ink: 'pink' }, // Lizzy, Jack and the Baby Peppers: no pack of its own, they are in every pack
];
/** The packs that can be opened, the way they stand on the shelf, and the pages of the album. */
export const SHELF = [0, 7, 8, 3, 6], ALBUM = [...SHELF, FAMILY];
