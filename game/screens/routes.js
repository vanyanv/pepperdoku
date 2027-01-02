// Which module makes which screen. main.js gives this list to the loader (ui/screen-loader.js), and everybody else asks by name: openScreen('album'), loadModule('shop').
//
// A new screen: add its name to `screens` of the module that has its VIEW, or a new entry.
//   load      imports it. Written out, because the website's build makes a file of its own of every import() it can read
//   file      the name of that file without .js: guard.js, on the website, looks for a file that didn't come by this name
//   together  other entries that are asked for at the same moment, because it needs them, now or at the next tap
//   screens   what openScreen() can open with it. Not the board ('play'), the poster after it ('end') and the opening ('open'):
//             those are brought to the front by hand, with showScreen()

const board = () => import('./play/play-screen.js'),
  album = () => import('./album/album.js'),
  signIn = () => import('./account/sign-in-steps.js');

export const ROUTES = {
  play: { load: board, file: 'play-screen', together: [], screens: [] },
  shop: {
    load: () => import('./packs/pack-shop.js'),
    file: 'pack-shop',
    together: ['album'],
    screens: ['packs', 'treats', 'stars', 'haul'],
  },
  album: { load: album, file: 'album', together: [], screens: ['album', 'one', 'theirs', 'inside', 'wishes'] },
  wardrobe: {
    load: () => import('./wardrobe/wardrobe.js'),
    file: 'wardrobe',
    together: ['album'],
    screens: ['wardrobe'],
  },
  signin: {
    load: signIn,
    file: 'sign-in-steps',
    together: [],
    screens: ['age', 'young', 'email', 'code', 'nick', 'hi', 'account', 'gone', 'guard'],
  },
  social: {
    load: () => import('./friends/friend-requests.js'),
    file: 'friend-requests',
    together: ['table', 'profile', 'album', 'signin'],
    screens: ['asks', 'seek'],
  },
  review: { load: () => import('./review/review.js'), file: 'review', together: [], screens: ['review'] },
  table: {
    load: () => import('./leaderboard/leaderboard.js'),
    file: 'leaderboard',
    together: ['social', 'profile', 'album', 'signin'],
    screens: ['table', 'how', 'over'],
  },
  profile: {
    load: () => import('./profile/profile.js'),
    file: 'profile',
    together: ['album', 'signin'],
    screens: ['who', 'paws', 'records', 'stats', 'sees', 'poster'],
  },
  tour: {
    load: () => import('./welcome/welcome.js'),
    file: 'welcome',
    together: [],
    screens: ['hello', 'gift', 'update', 'duel'],
  },
  shared: {
    load: () => import('./shared-link/shared-link.js'),
    file: 'shared-link',
    together: ['album'],
    screens: ['shared'],
  },
  duel: {
    load: () => import('./duel/duel.js'),
    file: 'duel',
    together: ['play'],
    screens: ['rivals', 'versus', 'round'],
  },
  hardcore: {
    load: () => import('./hardcore/hardcore.js'),
    file: 'hardcore',
    together: ['play'],
    screens: ['hardcore', 'fallen'],
  },
  news: { load: () => import('./news/news.js'), file: 'news', together: [], screens: ['news'] },
  menus: {
    load: () => import('./menu-screens.js'),
    file: 'menu-screens',
    together: [],
    screens: ['levels', 'month', 'endless', 'pictures', 'settings', 'privacy', 'hidden'],
  },
  /** No screens: everything that moves. It fills ui/motion-slot.js. */
  motion: { load: () => import('../motion/motion.js'), file: 'motion', together: [], screens: [] },
};
