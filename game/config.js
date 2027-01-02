// What the whole game agrees on. This file imports nothing, so everything may import it: the game, the website's build, the iPhone app and the tests.
// Rules that the server checks, too, are not here but in rules/: limits.js, calendar.js, duel-timing.js, points.js.

/** Shown in Settings. CHANGELOG.md says what each version brought, and the build stops when its newest entry is another one. */
export const VERSION = '2.34.0';

/** Where the website is. The app needs the whole address, for the server and the Privacy and Support pages. */
export const SITE_URL = 'https://pepperdoku.vercel.app';

/** Names things are kept under on the player's device. Never change one: whoever already plays would start from nothing. */
export const STORAGE = {
  /** The saved game */
  save: 'pepperdoku1',
  /** The packs a second time: a game from before there were any, still open in another tab, writes the saved game back without them */
  savePacks: 'pepperdoku1-packs',
  /** The iPhone app: when the saved game was last written */
  saveTime: 'pepperdoku1at',
  /** 1v1: the runs of friends that were already offered on this device, so none is offered twice */
  duelRuns: 'pepperdoku-runs',
  /** The letter about a new version that was put off with "Later" */
  letterLater: 'pepperdoku-later',
};

/** Names of the <meta> tags with which the build tells the game where it runs. Without them there is no server and the game plays alone. */
export const META = {
  /** Address of the leaderboard's function. Its neighbor is the account's */
  server: 'pd-api',
  /** Is this the iPhone app? */
  app: 'pd-app',
  /** The script that checks for bots */
  botCheck: 'pd-human',
  /** Are the privacy and support pages there? */
  infoPages: 'pd-pages',
  /** Is 1v1 switched on? */
  duels: 'pd-duel',
  /** From which day on the server deals the daily, see rules/calendar.js */
  serverDeals: 'pd-dealt',
  /** From which day on only levels the server saw being opened pay, see rules/calendar.js */
  levelsWatched: 'pd-watched',
};

/** Headers the game sends to the server. */
export const HEADERS = {
  /** A guest's secret key */
  guestKey: 'x-pepper-key',
  /** The app's version, so the server can ask for an update */
  appVersion: 'x-pepper-app',
};
