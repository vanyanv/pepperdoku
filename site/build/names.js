// Names the build has to know: what the game's folders are called in public, and which pictures are kept for playing offline.

/**
 * The public name of a folder in the game, /a/<name>-<hash>/, and what the names of its files start with there. Without an entry it is the folder's own name.
 * Games that are still open from before a release ask for these, and so do newer pages when a release is taken back. So a folder may move and be renamed in
 * the game, but it keeps its public name. The same goes for the ids in the pictures' names: saved games and shared links hold them.
 */
export const PUBLIC = {
  'art/poses/': 'b/b-',
  'art/album/': 'album/',
  'art/cards/small/': 't/',
  'art/cards/medium/': 'm/',
  'art/cards/large/': 'l/',
  'art/cards/depth/': 'depth/',
  'art/cards/nine-lives/': 'nine/',
  'art/cards/sin-pack/': 'sin/',
  'art/outfits/': 'fit/',
  'screens/packs/opening/': 'open/',
};

/** Files that are never part of the game. The real photos stay private: the website shows the painted album instead. */
export const NOT_GAME = /^\.|\.(mjs|md|txt|py)$|^(node_modules|photos)$/;

/** Endings of pictures, films and sounds */
export const MEDIA_TYPES = 'webp|mp4|webm|avif|mp3|jpg|png|gif|svg';

/** Modules of the game that the build itself uses, like the server: they have to work without a page. They are found by name, wherever they are. */
export const SHARED_MODULES = ['piece-catalog.js', 'prices.js', 'rarity.js'];

/** The first file with levels. The later ones are beside it, in levels/. */
export const FIRST_LEVELS = 'levels.json';

/** Pictures the offline worker downloads at the first visit, by their public names. One that is not there stops the build. */
export const OFFLINE_FIRST = [
  ...['none', 'none2', 'bow', 'bow-h', 'none-h'].map(n => `fit/${n}.webp`),
  ...['sit', 'sit2', 'curl', 'run', 'run2'].map(n => `b/b-${n}.webp`),
];
/** And those of the next minutes: the other posters, the poster after a board, and what a pack plays. */
export const OFFLINE_SOON = [
  ...['party', 'yarn', 'box', 'wave'].map(n => `b/b-${n}.webp`),
  ...['wsnow', 'astronaut', 'frostqueen', 'pirate', 'bee'].map(n => `fit/${n}.webp`),
  't/northern.webp',
  't/globe.webp',
  'open/a/tune.mp3',
];
/** And the small packs of the shop's grid */
export const OFFLINE_SOON_PACKS = /^open\/a\/s\w+\.webp$/;
