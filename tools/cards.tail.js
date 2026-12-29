
const card = ([id, name, pack, kind, fx, art, by, world = 0, glow]) => ({ id, name, pack, kind, fx, by: by || undefined, world, glow, outfit: kind > 9, ...(kind > 9 ? { ink: art, r: [0, 1, 2, 4, 8, 9][kind - 10] } : { art, r: kind }) });
/** Everything that hides in a pack, in the order packs.js counts on. */
export const LIST = ITEMS.map(card);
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
];
