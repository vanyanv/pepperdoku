// How rare things are. There are two scales: a thing's kind is what it was made as, and the rules until 2.32 went by it. Its rung is how rare it is today.

/** What the kinds are called. Number 7 was never used. */
export const KIND_NAMES = [
  'Regular',
  'Rare',
  'Super rare',
  'Full art',
  'Legendary',
  'Gold',
  'Baby',
  '',
  'Ultra rare',
  'Mega rare',
  'Regular outfit',
  'Rare outfit',
  'Super rare outfit',
  'Legendary outfit',
  'Ultra rare outfit',
  'Mega rare outfit',
];
/** The kinds from here on are outfits. */
export const FIRST_OUTFIT_KIND = 10;
export const isOutfitKind = kind => kind >= FIRST_OUTFIT_KIND;

/** The ladder of today, from the plainest up. A movie is a card that plays a film. The family is Lizzy, Jack and the Baby Peppers, who are in every pack. */
export const RUNGS = [
  'Regular',
  'Rare',
  'Super rare',
  'Full art',
  'Legendary',
  'Special art',
  'Movie',
  'Family',
  'Outfit',
];
/** Places in RUNGS that the rules ask for by name. */
export const RUNG = { REGULAR: 0, RARE: 1, FULL_ART: 3, LEGENDARY: 4, SPECIAL_ART: 5, MOVIE: 6, FAMILY: 7, OUTFIT: 8 };

const SPECIAL_KINDS = { gold: 5, baby: 6, ultraRare: 8, megaRare: 9 };
/** How rare a thing is today. art: 'v' for a card with a film. */
export function rungOf(kind, art) {
  if (isOutfitKind(kind)) return RUNG.OUTFIT;
  if (kind === SPECIAL_KINDS.baby || kind === SPECIAL_KINDS.megaRare) return RUNG.FAMILY;
  if (art === 'v') return RUNG.MOVIE;
  if (kind === SPECIAL_KINDS.gold || kind === SPECIAL_KINDS.ultraRare) return RUNG.SPECIAL_ART;
  return kind;
}

/** How often an outfit is of each kind, from regular to mega rare. Old and new packs share them out by this, so it never changes. */
export const OUTFIT_SHARES = [35, 28, 18, 11, 6, 2];
/** An outfit comes at the latest with so many packs, of whatever pack. Old packs counted it, too, so it never changes. */
export const OUTFIT_WITHIN = 90;
