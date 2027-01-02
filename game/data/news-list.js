// What each version brought, in Pepper's words: she says it herself, so "me" is Pepper. The page that lists it is screens/news/news.js.
//
// For a new version add an entry on top:
//   v         the version
//   items     its lines: { name, text, open, feature }
//     open      what a tap opens: a screen and what go() gives it, ['home', POSTER.daily] for a page of the home screen, or ['tour']
//     openForGuests   the same for somebody without an account, where that is another place
//     feature   what the line is about, when not everybody has that: a name from FEATURES in state/news-read.js. Who may have a feature (age, account) is decided
//               there, never here. Without it everybody reads the line
//     {words in braces}   are filled in for each player, see FILL there
//   letter    { title, note, open }: this version comes as a letter to everybody who already plays. open: what its "Show me" opens, without it the tour
//   tease     a screen that shows itself once to players who have read the last letter. In that letter it is one more line
// Without a letter a version only shows up in the list. This file loads with the News page, never at the start.

import { ALBUM, POSTER } from './numbered-places.js';

/** The tabs of Settings. */
const SETTINGS = { look: 0, board: 1, help: 3 };

/** Newest first. */
export const NEWS = [
  {
    v: '2.35.0',
    letter: {
      title: 'A pack from space',
      note: 'Far From Dinner is here. Hold it, and it takes off.',
      open: ['packs', 11],
    },
    items: [
      {
        feature: 'freePacks',
        name: '{your free packs} on me',
        text: 'Five more for everybody who plays with an account. They work for any pack.',
        open: ['gift'],
      },
      {
        feature: 'packsForJoining',
        name: '{packs for joining} on me',
        text: 'Sign up for free by {the last day for them}, and they are yours.',
        open: ['guard'],
      },
      {
        name: 'Far From Dinner',
        text: '52 cards and 3 outfits from space. Three of the cards are movies with sound.',
        open: ['packs', 11],
      },
      {
        name: 'Cards you can play with',
        text: 'Move a finger over the rare ones. My food floats away, and a black hole bends the card.',
        open: ['packs', 11],
      },
      {
        name: 'Seven packs, one price',
        text: 'Each is 15 treats. Deluxe, Christmas, The Day After and World Tour moved into the others, with all their cards.',
        open: ['packs'],
      },
    ],
  },
  {
    v: '2.34.0',
    letter: {
      title: 'Six packs, one way',
      note: 'Every pack costs the same and has the same chances now. What you have stays yours.',
      open: ['packs'],
    },
    items: [
      {
        feature: 'freePacks', // only for whoever really has them
        name: '{your free packs} on me',
        text: 'For everybody who plays with an account. Tap to open one. They work for any pack.',
        open: ['gift'],
      },
      {
        feature: 'packsForJoining',
        name: '{packs for joining} on me',
        text: 'Sign up for free by {the last day for them}, and they are yours.',
        open: ['guard'],
      },
      {
        name: 'Six packs',
        text: 'Each is 15 treats. Cat Gods is new. Deluxe, Christmas, The Day After and World Tour moved into the others, with all their cards.',
        open: ['packs'],
      },
      {
        name: 'My family is in every pack',
        text: 'Mom, Dad and seven Baby Peppers can be in any pack you open.',
        open: ['album'],
      },
      {
        name: '81 new cards',
        text: 'Six of them are movies with sound. Look for me in a storm of flour, on the moon and up in the northern lights.',
        open: ['packs'],
      },
      { name: 'Pick what you want', text: 'Stars get you any card or outfit you are missing.', open: ['stars'] },
      {
        feature: 'friends',
        name: 'All your friends on one page',
        text: 'Who wants to be friends, who you asked and everybody you have. If you hide somebody, you can’t see each other.',
        open: ['asks'],
      },
      {
        name: 'Easier to find your way',
        text: 'Back leads to where you were, my tips stay with you, and the levels show which ones aren’t perfect yet.',
        open: ['levels'],
      },
    ],
  },
  {
    v: '2.33.0',
    items: [
      {
        feature: 'duel',
        name: 'Think before you guess again',
        text: 'In a 1v1 each wrong guess leaves you stuck for longer than the last, most of all on hard boards. A new round starts over.',
        open: ['rivals'],
      },
    ],
  },
  {
    v: '2.32.0',
    items: [
      { name: 'Play all day', text: 'Every level pays treats now, however many you play.', open: ['treats'] },
      {
        name: 'An outfit for sure',
        text: '89 packs and nothing for me to wear? Then the next one with outfits has a new one.',
        open: ['packs'],
      },
      {
        name: 'More in Nine Lives',
        text: 'Legendary cards come twice as often. The packs you opened stay as they were.',
        open: ['packs', 7],
      },
    ],
  },
  {
    v: '2.31.0',
    items: [
      {
        name: 'Cards up close',
        text: 'Bigger, in a dark room, so they really shine. Tap Watch to see a card’s film.',
        open: ['album', ALBUM.newest],
      },
    ],
  },
  {
    v: '2.30.0',
    items: [
      {
        name: 'I tell you why',
        text: 'A wrong guess now says what gave it away, and it stays there until you tap again.',
        open: ['home', POSTER.level],
      },
      {
        name: 'Win, and play on',
        text: 'Your treats fill a row. When it’s full, open a pack right there and go on to the next level.',
        open: ['home', POSTER.level],
      },
      {
        name: 'Easier to find your way',
        text: 'The bright green button is always the next thing to do. The Menu has pictures now.',
        open: ['home', POSTER.level],
      },
    ],
  },
  {
    v: '2.29.0',
    items: [
      {
        name: 'Look inside a pack',
        text: 'Tap a pack to see every card in it. The gray ones you still have to find.',
        open: ['packs', 7],
      },
    ],
  },
  {
    v: '2.28.0',
    items: [
      {
        name: 'All your cards',
        text: 'Every one you have in one place, the newest or the rarest first.',
        open: ['album', ALBUM.newest],
      },
    ],
  },
  {
    v: '2.27.0',
    letter: { title: 'Two new packs', note: 'Come and have a look.', open: ['packs', 7] },
    items: [
      {
        name: 'Nine Lives',
        text: 'A new pack: 58 cards and 8 outfits. Nine cards play a film, with sound.',
        open: ['packs', 7],
      },
      {
        name: 'The Sin Pack',
        text: 'I was very bad in it. 51 cards and 4 outfits, and three more films.',
        open: ['packs', 8],
      },
      {
        name: 'All my cards, made new',
        text: 'New frames for all, new paintings for the rare ones. Tilt one and watch it shine.',
        open: ['album', ALBUM.newest],
      },
      {
        name: 'Outfits that move',
        text: 'My clothes catch the light now. The finest ones bring their own weather.',
        open: ['wardrobe'],
      },
    ],
  },
  {
    v: '2.26.0',
    items: [
      {
        name: 'One Menu button',
        text: 'News, Settings and How to play are together under Menu now.',
        open: ['home', POSTER.level],
      },
    ],
  },
  {
    v: '2.25.0',
    items: [
      {
        name: 'Show me off',
        text: 'Share a card or an outfit, and my picture goes along. The link opens the very same one.',
        open: ['album', ALBUM.newest],
      },
      {
        name: 'Beat my time?',
        text: 'Share your daily puzzle, and your friend lands on the same board with your time to beat.',
        open: ['home', POSTER.daily],
      },
    ],
  },
  {
    v: '2.23.1',
    items: [
      {
        feature: 'leaderboard',
        name: 'Leaderboard, one tap',
        text: 'It has its own button now, on the Friends page.',
        open: ['home', POSTER.friends],
      },
    ],
  },
  {
    v: '2.23.0',
    items: [
      {
        feature: 'leaderboard',
        name: 'Harder boards pay more',
        text: 'Points decide the leaderboard: more the further you get, double for hard ones.',
        open: ['how'],
      },
    ],
  },
  {
    v: '2.22.0',
    items: [
      {
        name: 'Night mode',
        text: 'If your phone is dark, so is the game, and I get a moon. Settings can turn it on or off.',
        open: ['settings', undefined, SETTINGS.look],
      },
    ],
  },
  {
    v: '2.21.0',
    items: [
      {
        name: 'No more long scrolling',
        text: 'Tabs on top, pages below. Tap an arrow or swipe, and everything fits your screen.',
        open: ['settings', undefined, SETTINGS.look],
      },
      {
        name: 'A shelf for my packs',
        text: 'My cards has every pack on one screen. Open one to see what you have, or what’s missing.',
        open: ['album', ALBUM.packs],
      },
    ],
  },
  {
    v: '2.20.0',
    items: [
      {
        name: 'Hardcore',
        text: 'No hints, no help, and one wrong guess ends it. Every board is a bit harder.',
        open: ['hardcore'],
      },
      {
        feature: 'friends',
        name: 'A list for the brave',
        text: 'The most boards on one life this week, among friends and everyone.',
        open: ['table', 'hard'],
      },
    ],
  },
  {
    v: '2.19.0',
    items: [
      {
        name: 'More ways to find me',
        text: 'Rush{and the others} share one page now. Look for Modes at the bottom.',
        open: ['home', POSTER.modes],
      },
    ],
  },
  {
    v: '2.17.0',
    items: [
      {
        feature: 'duel',
        name: 'Asleep? Race anyway',
        text: 'You go first. Your friend gets the same board when they’re back.',
        open: ['rivals'],
      },
    ],
  },
  {
    v: '2.16.0',
    items: [
      {
        name: 'Boards up to 12 by 12',
        text: 'Endless has bigger boards now, as hard as you like.',
        open: ['endless'],
      },
      {
        name: 'Less motion',
        text: 'Rather have me sit still? There’s a switch under Settings.',
        open: ['settings', undefined, SETTINGS.look],
      },
    ],
  },
  {
    v: '2.15.0',
    items: [
      {
        feature: 'leaderboard',
        name: 'A clearer leaderboard',
        text: 'It says who’s next, how far ahead they are, and how last week ended.',
        open: ['table', null, 'friends'],
        openForGuests: ['table', null, 'all'],
      },
      {
        feature: 'friends',
        name: 'Today, among friends',
        text: 'See everybody’s time, what was added to it, and who hasn’t played.',
        open: ['table', 'day', 'friends'],
      },
    ],
  },
  {
    v: '2.14.0',
    items: [
      {
        name: 'Your own page',
        text: 'Your days in paws, your records, and how far the next title is.',
        open: ['who'],
      },
      {
        feature: 'nickname',
        name: 'Who sees what',
        text: 'Strangers see less of you now, and you can keep your page for friends.',
        open: ['sees'],
      },
      {
        name: 'Show me off',
        text: 'A picture of me with your title on it. Share it or save it.',
        open: ['poster'],
      },
    ],
  },
  {
    v: '2.12.0',
    items: [
      {
        name: 'Show off my outfit',
        text: 'Share a win and your friends get a picture of me, in what I’m wearing.',
        open: ['wardrobe'],
      },
      {
        feature: 'friends',
        name: 'Look who’s asking',
        text: 'Friend requests and friend links show how their Pepper is dressed.',
        open: ['table', null, 'friends'],
      },
    ],
  },
  {
    v: '2.11.0',
    items: [
      {
        feature: 'account',
        name: 'Your things are safe',
        text: 'Cards and outfits are on your account the moment you see them. Your board style comes along to a new phone, too.',
        open: ['album'],
      },
    ],
  },
  {
    v: '2.10.0',
    items: [
      {
        name: 'Mend a streak',
        text: 'Missed a day? Find me in the calendar and your days in a row live on. Once a week.',
        open: ['month'],
      },
      {
        name: 'Only my button',
        text: 'If a double tap places me by accident, switch it off under Settings.',
        open: ['settings', undefined, SETTINGS.board],
      },
      {
        feature: 'report',
        name: 'Tell me what’s wrong',
        text: 'Something broken? Settings has a button for it now.',
        open: ['settings', undefined, SETTINGS.help],
      },
    ],
  },
  {
    v: '2.9.0',
    items: [
      {
        name: 'New levels from 201 on',
        text: 'They come in waves: two hard ones in every ten, and a rest after each.',
        open: ['levels'],
      },
      {
        name: 'Big quilts',
        text: '12 by 12, every fifty levels from level 500 on. Each one pays 12 treats.',
        open: ['home', POSTER.level],
      },
      {
        name: 'Hard levels pay 5 treats',
        text: 'However it goes, all day long. Other levels pay 1, or 2 without a slip or hint.',
        open: ['treats'],
      },
    ],
  },
  {
    v: '2.8.0',
    items: [
      {
        name: 'See what’s yours',
        text: 'My cards shows only the ones you have. What’s missing waits in its own tab.',
        open: ['album'],
      },
      {
        name: 'Her outfits',
        text: 'Hers are big and bright. The rest are shapes until you find them.',
        open: ['wardrobe'],
      },
    ],
  },
  {
    v: '2.7.0',
    tease: 'duel',
    items: [
      {
        feature: 'duel',
        name: '1v1 is here',
        text: 'Race a friend on the same board. You pick the size, how hard it is and how it looks.',
        open: ['rivals'],
      },
    ],
  },
  {
    v: '2.6.0',
    items: [
      {
        name: 'Hard levels',
        text: 'About one in five is a tough one. It says so, and it pays extra treats.',
        open: ['levels'],
      },
      {
        name: 'I can tidy up',
        text: 'Find me, and I cross off the squares touching me. Switch it on under “Cross off for me”.',
        open: ['settings', undefined, SETTINGS.board],
      },
      {
        name: 'One slip hurts less',
        text: 'The first wrong guess takes a fifth of a level’s points, not half.',
        open: ['table', null, 'all'],
      },
    ],
  },
  {
    v: '2.3.0',
    items: [
      {
        name: 'I can’t sit still',
        text: 'I blink, I breathe, I watch your finger. The quilt sews itself together, too.',
        open: ['home', POSTER.level],
      },
    ],
  },
  {
    v: '2.1.0',
    items: [
      {
        name: 'My quilt is back',
        text: 'The colorful board, as it always was. Candy is a louder one. Pick yours under Board style.',
        open: ['settings', undefined, SETTINGS.look],
      },
    ],
  },
  {
    v: '2.0.0',
    letter: { title: 'I redecorated', word: 'New!' },
    items: [
      {
        name: 'The whole game looks new',
        text: 'Six posters, one swipe apart.',
        open: ['tour'],
      },
      {
        name: 'Boards to pick from',
        text: 'Six styles. One is made to be extra easy to see.',
        open: ['settings', undefined, SETTINGS.look],
      },
      { name: 'Five cards in every pack', text: 'And seven ways to open one.', open: ['packs'] },
      { name: 'Outfits', text: 'I dress up now. Look for them in packs.', open: ['wardrobe'] },
      { name: 'Stars', text: 'Packs give you some. Trade them for the one you want.', open: ['stars'] },
    ],
  },
  {
    v: '1.21.0',
    items: [
      {
        name: 'Hide or report a name',
        text: 'Seen a nickname that hisses? Tap it on the leaderboard.',
        open: ['table', null, 'all'],
      },
    ],
  },
  {
    v: '1.20.0',
    items: [
      {
        name: 'Friends',
        text: 'Send your link, or ask by nickname. You both have to say yes.',
        open: ['table', null, 'friends'],
      },
    ],
  },
  {
    v: '1.16.0',
    items: [
      {
        name: 'A new race every week',
        text: 'Your best 40 levels and your dailies count, from Monday to Sunday.',
        open: ['table', null, 'all'],
      },
    ],
  },
  {
    v: '1.15.0',
    items: [
      {
        name: 'Points need a connection',
        text: 'From December 29, open a level online and it earns points. Offline I’m still there, just not counting.',
        open: ['home', POSTER.level],
      },
    ],
  },
  {
    v: '1.13.0',
    items: [{ name: 'How you’re doing', text: 'A title for you, and everything I’ve counted.', open: ['who'] }],
  },
  {
    v: '1.9.0',
    items: [
      { name: 'Levels 50 to 200', text: 'Small boards, then big ones, up to 11 by 11.', open: ['home', POSTER.level] },
    ],
  },
  { v: '1.7.0', items: [{ name: 'Pepper cards', text: 'Treats open packs with cards of me.', open: ['album'] }] },
  {
    v: '1.5.0',
    items: [
      {
        name: 'Pepper Rush',
        text: 'Clear as many boards as you can in 3 minutes. I’ll time you.',
        open: ['home', POSTER.modes],
      },
      {
        name: 'Pet Pepper',
        text: 'Stroke me on the home screen. Careful with the belly.',
        open: ['home', POSTER.level],
      },
      { name: 'Perfect boards', text: 'Find all of me with no misses and no help.', open: ['home', POSTER.level] },
    ],
  },
];
