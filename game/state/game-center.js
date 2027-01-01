// Game Center, in the iPhone app only: two leaderboards and twelve awards, all from progress the save already holds.
// The website never gets past `native.app`. The names and texts players see are typed into App Store Connect: store/game-center.md.
import { E } from './game.js';
import { native } from '../platform/iphone.js';
import { people } from './account/account.js';
import { longest } from '../rules/ranks.js';

/* The ids. Apple never lets one change once it exists, and they are written nowhere else in the code. */
export const BOARDS = { points: 'pepperdoku.points', rush: 'pepperdoku.rush' };
export const AWARDS = [
  // each looks at what progress() below counts
  ['pepperdoku.first', p => p.levels >= 1],
  ['pepperdoku.levels50', p => p.levels >= 50],
  ['pepperdoku.levels200', p => p.levels >= 200],
  ['pepperdoku.perfect10', p => p.perfect >= 10],
  ['pepperdoku.perfect50', p => p.perfect >= 50],
  ['pepperdoku.perfect100', p => p.perfect >= 100],
  ['pepperdoku.streak7', p => p.streak >= 7],
  ['pepperdoku.streak30', p => p.streak >= 30],
  ['pepperdoku.rush3', p => p.rush >= 3],
  ['pepperdoku.rush8', p => p.rush >= 8],
  ['pepperdoku.cards16', p => p.cards >= 16],
  ['pepperdoku.naps1000', p => p.naps >= 1000],
];
/** What the awards and leaderboards look at. cards: how many different ones the player has */
export const progress = (s, cards = 0) => ({
  levels: s.lvl,
  perfect: Object.values(s.stars).filter(v => v === 3).length,
  streak: longest(Object.keys(s.daily)),
  rush: s.rush.best,
  cards,
  naps: s.naps,
});

// Nothing may pop up while a puzzle is being played.
const busy = () => !!E.R || (!!E.G && !E.G.won && !E.G.lost);

function createCenter() {
  if (!native.app)
    return {
      app: false,
      live: false,
      look() {},
      start() {},
      again() {},
      open: async () => ({ live: false, text: '' }),
    };
  const known = () => E.S.set.center; // stays when the player signs out of PepperDoku or erases: what Game Center has, it keeps
  let live = false; // signed in right now, as `me`
  let me = '';
  let timer = 0;
  let sending = false;
  let rest = 0;
  let cards = () => 0;
  const ask = (method, options) => native.call('GameCenter', method, options, 10000);

  function take(r) {
    // what the plugin tells about the player
    const was = live;
    live = !!r?.signedIn;
    const center = known();
    if (live) {
      me = r.player || '';
      if (me !== center.who) Object.assign(center, { who: me, done: [], points: 0, rush: 0 });
      center.on = true;
    } else if (r?.declined) center.on = false; // no connection is not a no
    E.saveNow();
    if (live !== was) E.emit('center', live);
    look();
  }
  const signIn = asked =>
    native.call('GameCenter', 'signIn', { ask: asked, known: known().on }, 0).then(r => {
      take(r);
      return r;
    }); // it takes as long as the player does, and a late answer still counts

  /** After every save. Whatever Game Center hasn't had yet goes out a moment later, and never in the middle of a puzzle. */
  function look(ms = 1500) {
    if (live && !timer)
      timer = setTimeout(
        () => {
          timer = 0;
          send();
        },
        Math.max(ms, rest - Date.now()),
      );
  }
  async function send() {
    if (!live || sending || busy()) return;
    sending = true;
    const who = known().who;
    const p = progress(E.S, cards());
    const had = known();
    const ids = AWARDS.filter(([id, done]) => !had.done.includes(id) && done(p)).map(a => a[0]);
    let sent = false;
    let failed = false;
    const give = async (method, options, note) => {
      try {
        await ask(method, options);
        if (known().who === who) {
          note(known());
          sent = true;
        }
      } catch {
        failed = true;
      }
    }; // only an answer counts as sent. Twice does no harm
    if (ids.length)
      await give('unlock', { ids }, c => {
        c.done = [...new Set([...c.done, ...ids])];
      });
    for (const [name, score] of [
      ['points', people.me().points],
      ['rush', p.rush],
    ])
      if (score > had[name])
        await give('submit', { board: BOARDS[name], score }, c => {
          c[name] = score;
        });
    sending = false;
    if (failed) rest = Date.now() + 60000;
    if (sent) E.saveNow(); // which looks again
  }

  native.on('GameCenter', 'changed', take);
  E.on('saved', () => look());
  const again = () => {
    if (live && known().who !== me) take({ signedIn: true, player: me });
  };
  E.on('adopt', again);
  return {
    app: true,
    get live() {
      return live;
    },
    look: () => look(),
    again, // the save was swapped for its copy, which may tell of somebody else's awards
    /** The button in Settings: "Open Game Center" when live, "Sign in to Game Center" when not. Answers what to say under it, '' for nothing. */
    async open() {
      if (live)
        return ask('open').then(
          () => ({ live, text: '' }),
          () => ({ live, text: 'Game Center did not open. Please try again.' }),
        );
      const r = await signIn(true).catch(() => null);
      return {
        live,
        text: live
          ? 'You’re in. Pepper is hanging up your awards.'
          : r?.declined
            ? 'Game Center is off. You can sign in from your iPhone’s Settings, under Game Center.'
            : 'Game Center did not answer. Please try again later.',
      };
    },
    /** Once, a moment after the start. count: tells how many different cards the player has. Quiet: only for somebody who uses Game Center already. No answer at all means iOS is asking them to sign in, so the next start leaves them alone. */
    start(count) {
      if (count) cards = count;
      let heard = false;
      signIn(false).then(
        () => {
          heard = true;
        },
        () => {},
      );
      setTimeout(() => {
        if (!heard && known().on) {
          known().on = false;
          E.saveNow();
        }
      }, 12000);
    },
  };
}
/** Game Center for the whole game: { app, live, look, again, open, start }. On the website none of it does anything. */
export const center = createCenter();
