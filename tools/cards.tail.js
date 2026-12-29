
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
  ["l9_curtain","Halfway up",7,0,0,"d"],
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
];

const card = ([id, name, pack, kind, fx, art, by, world = 0, glow]) => ({ id, name, pack, kind, fx, by: by || undefined, world, glow, place: !!world || id.startsWith('w9_'), outfit: kind > 9, ...(kind > 9 ? { ink: art, r: [0, 1, 2, 4, 8, 9][kind - 10] } : { art, r: kind }) });
/** Everything that hides in a pack, in the order packs.js counts on. */
export const LIST = [...ITEMS, ...MORE].map(card);
/** Won by playing: never in a pack, never for treats or stars. */
export const PRIZES = EARNED.map(card);
/** Pepper as she is. Always there. */
export const PLAIN = { id: 'none', name: 'Just Pepper', pack: -1, kind: -1, r: 0, outfit: true, ink: 'tomato' };
const ALL = new Map([PLAIN, ...LIST, ...PRIZES].map(c => [c.id, c]));
export const item = id => ALL.get(id);
/** The same as rows. Card: id, name, pack, rarity (0 to 9). Outfit: id, name, rarity, ink, pack. */
export const CARDS = LIST.filter(c => !c.outfit).map(c => [c.id, c.name, c.pack, c.r]), OUTFITS = [PLAIN, ...LIST, ...PRIZES].filter(c => c.outfit).map(c => [c.id, c.name, c.r, c.ink, c.pack]);
/** Babies and megas: nobody can see them until they find one. */
export const secret = c => c.kind === 6 || c.kind === 9;
{ const n = {}; for (const c of LIST) if (!c.outfit && !secret(c)) c.n = n[c.pack] = (n[c.pack] || 0) + 1; }
/** How a pack looks, in the order of PACKS in packs.js. Prices, seasons and odds are over there. */
export const LOOKS = [
  { name: 'Snowed In', file: 'snow', ink: 'cobalt', when: 'January’s pack', does: 'Crack the ice' },
  { name: 'Christmas', file: 'xmas', ink: 'tomato', when: 'Until January 6', does: 'Untie the bow' },
  { name: 'The Day After', file: 'after', ink: 'pink', when: 'New after Christmas', does: 'Shake it till it pops' },
  { name: 'Classic', file: 'classic', ink: 'leaf', when: 'Always here', does: 'Claw it open' },
  { name: 'Deluxe', file: 'deluxe', ink: 'marigold', when: 'Super rare or better', does: 'Turn the lock' },
  { name: 'World Tour', file: 'tour', ink: 'sky', when: 'Places and giant food', does: 'Fly it up' },
  { name: 'Make Believe', file: 'dream', ink: 'violet', when: 'Full art or better', does: 'Draw the star' },
  { name: 'Nine Lives', file: 'nine', ink: 'violet', when: 'New: nine lives, nine films', does: 'Wake the eyes', heard: true /* its films have sound: l/<id>.mp3 */ },
];
