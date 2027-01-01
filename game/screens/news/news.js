// What each version brought, in Pepper's words, and the page that lists it. She says it herself, so "me" is Pepper.
import { E } from '../../state/game.js';
import { cards } from '../../state/collection/collection.js';
import { people } from '../../state/account/account.js';
import * as ui from '../../ui/screens.js';
const { VIEW, INK, go, home, each, topper } = ui;

/** The end of January 1 in California: an account made before this gets 10 free packs. The server decides, see freePacks in packs.js. */
export const GIFT_UNTIL = Date.UTC(2027, 0, 2, 8);
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** Small numbers as words: "Ten". */
export const word = n => WORDS[n] || String(n);

/* Newest first. For a new version, add an entry on top. go: what a tap opens. when: only shown while this is true. tour: in the letter it starts the tour. In a getter, a text can say what is so right now.
   tease: a screen that shows itself once, to players who have read the last letter. In that letter it is one more line.
   letter: how she tells players who already play; go is what its "Show me" opens, without it the tour. Without a letter, the version only shows up in this list. */
const boards = () => go('settings', undefined, 0),
  table = everyone => go('table', null, everyone ? 'all' : 'friends'),
  play = i => home(i);
export const NEWS = [
  {
    v: '2.33.0',
    items: [
      {
        when: () => people.api && !people.young() && people.duels,
        name: 'Think before you guess again',
        text: 'In a 1v1 each wrong guess leaves you stuck for longer than the last, most of all on hard boards. A new round starts over.',
        go: () => go('rivals'),
      },
    ],
  },
  {
    v: '2.32.0',
    items: [
      { name: 'Play all day', text: 'Every level pays treats now, however many you play.', go: () => go('treats') },
      {
        name: 'An outfit for sure',
        text: '89 packs and nothing for me to wear? Then the next one with outfits has a new one.',
        go: () => go('packs'),
      },
      {
        name: 'More in Nine Lives',
        text: 'Legendary cards come twice as often. The packs you opened stay as they were.',
        go: () => go('packs', 7),
      },
    ],
  },
  {
    v: '2.31.0',
    items: [
      {
        name: 'Cards up close',
        text: 'Bigger, in a dark room, so they really shine. Tap Watch to see a card’s film.',
        go: () => go('album', -2),
      },
    ],
  },
  {
    v: '2.30.0',
    items: [
      {
        name: 'I tell you why',
        text: 'A wrong guess now says what gave it away, and it stays there until you tap again.',
        go: () => play(0),
      },
      {
        name: 'Win, and play on',
        text: 'Your treats fill a row. When it’s full, open a pack right there and go on to the next level.',
        go: () => play(0),
      },
      {
        name: 'Easier to find your way',
        text: 'The bright green button is always the next thing to do. The Menu has pictures now.',
        go: () => play(0),
      },
    ],
  },
  {
    v: '2.29.0',
    items: [
      {
        name: 'Look inside a pack',
        text: 'Tap a pack to see every card in it. The gray ones you still have to find.',
        go: () => go('packs', 7),
      },
    ],
  },
  {
    v: '2.28.0',
    items: [
      {
        name: 'All your cards',
        text: 'Every one you have in one place, the newest or the rarest first.',
        go: () => go('album', -2),
      },
    ],
  },
  {
    v: '2.27.0',
    letter: { title: 'Two new packs', note: 'Come and have a look.', go: () => go('packs', 7) },
    items: [
      {
        name: 'Nine Lives',
        text: 'A new pack: 58 cards and 8 outfits. Nine cards play a film, with sound.',
        go: () => go('packs', 7),
      },
      {
        name: 'The Sin Pack',
        text: 'I was very bad in it. 51 cards and 4 outfits, and three more films.',
        go: () => go('packs', 8),
      },
      {
        name: 'All my cards, made new',
        text: 'New frames for all, new paintings for the rare ones. Tilt one and watch it shine.',
        go: () => go('album', -2),
      },
      {
        name: 'Outfits that move',
        text: 'My clothes catch the light now. The finest ones bring their own weather.',
        go: () => go('wardrobe'),
      },
    ],
  },
  {
    v: '2.26.0',
    items: [
      {
        name: 'One Menu button',
        text: 'News, Settings and How to play are together under Menu now.',
        go: () => play(0),
      },
    ],
  },
  {
    v: '2.25.0',
    items: [
      {
        name: 'Show me off',
        text: 'Share a card or an outfit, and my picture goes along. The link opens the very same one.',
        go: () => go('album', -2),
      },
      {
        name: 'Beat my time?',
        text: 'Share your daily puzzle, and your friend lands on the same board with your time to beat.',
        go: () => play(1),
      },
    ],
  },
  {
    v: '2.23.1',
    items: [
      {
        when: () => people.api,
        name: 'Leaderboard, one tap',
        text: 'It has its own button now, on the Friends page.',
        go: () => play(5),
      },
    ],
  },
  {
    v: '2.23.0',
    items: [
      {
        when: () => people.api,
        name: 'Harder boards pay more',
        text: 'Points decide the leaderboard: more the further you get, double for hard ones.',
        go: () => go('how'),
      },
    ],
  },
  {
    v: '2.22.0',
    items: [
      {
        name: 'Night mode',
        text: 'If your phone is dark, so is the game, and I get a moon. Settings can turn it on or off.',
        go: () => go('settings', undefined, 0),
      },
    ],
  },
  {
    v: '2.21.0',
    items: [
      {
        name: 'No more long scrolling',
        text: 'Tabs on top, pages below. Tap an arrow or swipe, and everything fits your screen.',
        go: () => go('settings', undefined, 0),
      },
      {
        name: 'A shelf for my packs',
        text: 'My cards has every pack on one screen. Open one to see what you have, or what’s missing.',
        go: () => go('album', -3),
      },
    ],
  },
  {
    v: '2.20.0',
    items: [
      {
        name: 'Hardcore',
        text: 'No hints, no help, and one wrong guess ends it. Every board is a bit harder.',
        go: () => go('hardcore'),
      },
      {
        when: () => people.on() && !people.young(),
        name: 'A list for the brave',
        text: 'The most boards on one life this week, among friends and everyone.',
        go: () => go('table', 'hard'),
      },
    ],
  },
  {
    v: '2.19.0',
    items: [
      {
        name: 'More ways to find me',
        get text() {
          return `Rush${people.duels && !people.young() ? ', Endless and 1v1' : ' and Endless'} share one page now. Look for Modes at the bottom.`;
        },
        go: () => play(2),
      },
    ],
  },
  {
    v: '2.17.0',
    items: [
      {
        when: () => people.api && !people.young() && people.duels,
        name: 'Asleep? Race anyway',
        text: 'You go first. Your friend gets the same board when they’re back.',
        go: () => go('rivals'),
      },
    ],
  },
  {
    v: '2.16.0',
    items: [
      {
        name: 'Boards up to 12 by 12',
        text: 'Endless has bigger boards now, as hard as you like.',
        go: () => go('endless'),
      },
      {
        name: 'Less motion',
        text: 'Rather have me sit still? There’s a switch under Settings.',
        go: () => go('settings', undefined, 0),
      },
    ],
  },
  {
    v: '2.15.0',
    items: [
      {
        when: () => people.api,
        name: 'A clearer leaderboard',
        text: 'It says who’s next, how far ahead they are, and how last week ended.',
        go: () => table(!people.on()),
      },
      {
        when: () => people.on() && !people.young(),
        name: 'Today, among friends',
        text: 'See everybody’s time, what was added to it, and who hasn’t played.',
        go: () => go('table', 'day', 'friends'),
      },
    ],
  },
  {
    v: '2.14.0',
    items: [
      {
        name: 'Your own page',
        text: 'Your days in paws, your records, and how far the next title is.',
        go: () => go('who'),
      },
      {
        when: () => people.on() && !!E.S.me.name,
        name: 'Who sees what',
        text: 'Strangers see less of you now, and you can keep your page for friends.',
        go: () => go('sees'),
      },
      {
        name: 'Show me off',
        text: 'A picture of me with your title on it. Share it or save it.',
        go: () => go('poster'),
      },
    ],
  },
  {
    v: '2.12.0',
    items: [
      {
        name: 'Show off my outfit',
        text: 'Share a win and your friends get a picture of me, in what I’m wearing.',
        go: () => go('wardrobe'),
      },
      {
        when: () => people.on() && !people.young(),
        name: 'Look who’s asking',
        text: 'Friend requests and friend links show how their Pepper is dressed.',
        go: () => table(false),
      },
    ],
  },
  {
    v: '2.11.0',
    items: [
      {
        when: () => people.on(),
        name: 'Your things are safe',
        text: 'Cards and outfits are on your account the moment you see them. Your board style comes along to a new phone, too.',
        go: () => go('album'),
      },
    ],
  },
  {
    v: '2.10.0',
    items: [
      {
        name: 'Mend a streak',
        text: 'Missed a day? Find me in the calendar and your days in a row live on. Once a week.',
        go: () => go('month'),
      },
      {
        name: 'Only my button',
        text: 'If a double tap places me by accident, switch it off under Settings.',
        go: () => go('settings', undefined, 1),
      },
      {
        when: () => people.api && !people.young(),
        name: 'Tell me what’s wrong',
        text: 'Something broken? Settings has a button for it now.',
        go: () => go('settings', undefined, 3),
      },
    ],
  },
  {
    v: '2.9.0',
    items: [
      {
        name: 'New levels from 201 on',
        text: 'They come in waves: two hard ones in every ten, and a rest after each.',
        go: () => go('levels'),
      },
      {
        name: 'Big quilts',
        text: '12 by 12, every fifty levels from level 500 on. Each one pays 12 treats.',
        go: () => play(0),
      },
      {
        name: 'Hard levels pay 5 treats',
        text: 'However it goes, all day long. Other levels pay 1, or 2 without a slip or hint.',
        go: () => go('treats'),
      },
    ],
  },
  {
    v: '2.8.0',
    items: [
      {
        name: 'See what’s yours',
        text: 'My cards shows only the ones you have. What’s missing waits in its own tab.',
        go: () => go('album'),
      },
      {
        name: 'Her outfits',
        text: 'Hers are big and bright. The rest are shapes until you find them.',
        go: () => go('wardrobe'),
      },
    ],
  },
  {
    v: '2.7.0',
    tease: 'duel',
    items: [
      {
        when: () => people.api && !people.young() && people.duels,
        name: '1v1 is here',
        text: 'Race a friend on the same board. You pick the size, how hard it is and how it looks.',
        go: () => go('rivals'),
      },
    ],
  },
  {
    v: '2.6.0',
    items: [
      {
        name: 'Hard levels',
        text: 'About one in five is a tough one. It says so, and it pays extra treats.',
        go: () => go('levels'),
      },
      {
        name: 'I can tidy up',
        text: 'Find me, and I cross off the squares touching me. Switch it on under “Cross off for me”.',
        go: () => go('settings', undefined, 1),
      },
      {
        name: 'One slip hurts less',
        text: 'The first wrong guess takes a fifth of a level’s points, not half.',
        go: () => table(true),
      },
    ],
  },
  {
    v: '2.3.0',
    items: [
      {
        name: 'I can’t sit still',
        text: 'I blink, I breathe, I watch your finger. The quilt sews itself together, too.',
        go: () => play(0),
      },
    ],
  },
  {
    v: '2.1.0',
    items: [
      {
        name: 'My quilt is back',
        text: 'The colorful board, as it always was. Candy is a louder one. Pick yours under Board style.',
        go: boards,
      },
    ],
  },
  {
    v: '2.0.0',
    letter: { title: 'I redecorated', word: 'New!' },
    items: [
      {
        when: () => cards.free > 0,
        get name() {
          return `${word(cards.free)} ${cards.free === 1 ? 'pack' : 'packs'} on me`;
        },
        text: 'A thank-you for being here early. Tap to open one.',
        go: () => go('gift'),
      }, // only for whoever really has them
      {
        tour: true,
        name: 'The whole game looks new',
        text: 'Six posters, one swipe apart.',
        go: () => ui.lazy('tour').then(m => m.tour()),
      },
      { name: 'Boards to pick from', text: 'Six styles. One is made to be extra easy to see.', go: boards },
      { name: 'Five cards in every pack', text: 'And seven ways to open one.', go: () => go('packs') },
      { name: 'Outfits', text: 'I dress up now. Look for them in packs.', go: () => go('wardrobe') },
      { name: 'Stars', text: 'Packs give you some. Trade them for the one you want.', go: () => go('stars') },
    ],
  },
  {
    v: '1.21.0',
    items: [
      {
        name: 'Hide or report a name',
        text: 'Seen a nickname that hisses? Tap it on the leaderboard.',
        go: () => table(true),
      },
    ],
  },
  {
    v: '1.20.0',
    items: [
      {
        name: 'Friends',
        text: 'Send your link, or ask by nickname. You both have to say yes.',
        go: () => table(false),
      },
    ],
  },
  {
    v: '1.16.0',
    items: [
      {
        name: 'A new race every week',
        text: 'Your best 40 levels and your dailies count, from Monday to Sunday.',
        go: () => table(true),
      },
    ],
  },
  {
    v: '1.15.0',
    items: [
      {
        name: 'Points need a connection',
        text: 'From December 29, open a level online and it earns points. Offline I’m still there, just not counting.',
        go: () => play(0),
      },
    ],
  },
  {
    v: '1.13.0',
    items: [{ name: 'How you’re doing', text: 'A title for you, and everything I’ve counted.', go: () => go('who') }],
  },
  {
    v: '1.9.0',
    items: [{ name: 'Levels 50 to 200', text: 'Small boards, then big ones, up to 11 by 11.', go: () => play(0) }],
  },
  { v: '1.7.0', items: [{ name: 'Pepper cards', text: 'Treats open packs with cards of me.', go: () => go('album') }] },
  {
    v: '1.5.0',
    items: [
      { name: 'Pepper Rush', text: 'Clear as many boards as you can in 3 minutes. I’ll time you.', go: () => play(2) },
      { name: 'Pet Pepper', text: 'Stroke me on the home screen. Careful with the belly.', go: () => play(0) },
      { name: 'Perfect boards', text: 'Find all of me with no misses and no help.', go: () => play(0) },
    ],
  },
];
/** The items of a version that are true for this player right now. */
export const items = n => n.items.filter(i => !i.when || i.when());
const newer = (a, b) => {
  const x = a.split('.'),
    y = b.split('.');
  for (let i = 0; i < 3; i++) if (+x[i] !== +y[i]) return (+x[i] || 0) > (+y[i] || 0);
  return false;
};
/** The versions somebody hasn't read about yet, newest first. */
export const since = (seen, list = NEWS) => list.filter(n => newer(n.v, seen || '0'));

const played = () => {
  const s = E.S;
  return !!(
    s.lvl ||
    s.naps ||
    s.endless.won ||
    s.rush.runs ||
    s.cards.log ||
    Object.keys(s.daily).length ||
    Object.keys(s.cur).length ||
    s.acct.on
  );
};
export const newcomer = () => !E.S.seen && !played();
/** News this player hasn't read, for the dot on the News button. A new player has none: old news is not news to them. */
export const unread = () => (newcomer() ? [] : since(E.S.seen));
export const read = () => {
  if (E.S.seen !== E.VERSION) {
    E.S.seen = E.VERSION;
    E.saveNow();
  }
  E.emit('news');
};

/** One update on a page, the newest first. The one that was open stays open until home. */
let at = 0,
  fresh = new Set();
ui.onShow(id => {
  if (id === 'home') {
    at = 0;
    fresh = new Set();
  }
});
VIEW.news = (back = () => home()) => {
  unread()
    .flatMap(items)
    .forEach(i => fresh.add(i));
  const all = NEWS.filter(n => items(n).length);
  at = Math.min(at, all.length - 1);
  const n = all[at],
    l = items(n),
    to = i => {
      at = i;
      go('news', back);
    };
  return {
    ink: 'cobalt',
    cls: 'sign news snug',
    title: `New in ${n.v.replace(/\.0$/, '')}`,
    note: `${at ? 'Update' : 'The newest update.'} ${at + 1} of ${all.length}.`,
    back,
    body: `<div class="page pg" style="--c:${INK('cobalt')}"><div class="hero pose"><span class="fit"><span>News</span></span>${topper('mail', 112, -30, 58)}</div>${l.map(i => `<button class="line two2"><span>${i.name}<small>${i.text}</small></span>${fresh.has(i) ? '<em>New</em>' : ''}</button>`).join('')}</div>`,
    acts: [
      ['Newer', () => at && ui.turnTo(() => to(at - 1), -1), at ? '' : 'off'],
      ['Older', () => at < all.length - 1 && ui.turnTo(() => to(at + 1), 1), at < all.length - 1 ? '' : 'off'],
    ],
    wire: s => {
      each(s, '.line', (e, i) => l[i].go());
      ui.leaf(s, at, all.length, to);
      ui.after(read);
    },
  };
};
