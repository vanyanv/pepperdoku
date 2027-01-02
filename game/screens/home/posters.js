// What each poster of the home screen says and opens: a big word, a title, a line of facts, and its buttons. Only words, no elements.
//
// A poster:
//   id, tab, ink         its name, the word on its button at the bottom, its color
//   big, word, note      functions: the large word, the title, the line below. They are asked again whenever the saved game changes
//   art                  HTML of its picture. What is in it depends on the player, see poster-pictures.js
//   go(playFrom)         what a tap on the poster does. playFrom(start) starts a board and shows on the button that it waits, see play-button.js
//   press                function: the words on its one large button
//   duo                  more buttons, two or three without `press`: [words or what gives them, what it does, class, question whether it is there]
//   hasRow               a row can stand on it: of treats, or about a missed day
import { POSTER } from '../../data/numbered-places.js';
import { goSignUp } from '../../parts/go-sign-up.js';
import { DAILY_TREATS } from '../../rules/packs/treats.js';
import { PACK_PRICE } from '../../rules/packs/prices.js';
import { KINDS } from '../../rules/daily-rhythm.js';
import { apart, nth } from '../../rules/ranks.js';
import { formatNumber, counted } from '../../lib/numbers.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { lastWeek, thisWeek } from '../../state/last-week.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { poseAddress } from '../../parts/pepper-pictures.js';
import { toast } from '../../ui/toast.js';

const NEEDS_CONNECTION = 'That needs a connection.',
  TOO_YOUNG = 'Friends come later. Everything else is yours.';

/** The color of the first poster goes with what she wears. */
export const inkOfOutfit = () => cards.ink || 'marigold';
/** How many packs the player could open right now. */
export const packsWaiting = () => cards.free + packsToBuy();
const packsToBuy = () => (cards.treats / PACK_PRICE) | 0;

/* ---------- Level ---------- */
const hasBegunLevel = () => E.S.cur.j?.id === E.S.lvl;
/** What the next level can bring on the leaderboard, for whoever is on it. */
function pointsNote() {
  const isSpecial = E.isHard(E.S.lvl) || E.isBig(E.S.lvl);
  if (!people.on()) return isSpecial ? '.' : '';
  return `${isSpecial ? ' and up to' : '. Up to'} ${counted(E.worth(E.S.lvl), 'point')}.`;
}
function levelNote() {
  const { n } = E.levelInfo(E.S.lvl),
    size = n ? `${n} by ${n}` : 'A new board';
  if (hasBegunLevel()) return `${size}. Right where you left it.`;
  const special = E.isHard(E.S.lvl)
    ? '. A hard one, for 5 treats'
    : E.isBig(E.S.lvl)
      ? '. A big one, for 12 treats'
      : '';
  return size + special + pointsNote();
}

/* ---------- Daily ---------- */
const isDailyDone = () => E.S.daily[E.dayKey()];
const hasBegunDaily = () => E.S.cur.d?.id === E.dayKey();
/** Today's board, before it is opened: "Today’s is 8 by 8 and medium. It pays 15 treats." */
function todaysBoard() {
  const { n, t: kind } = E.today() || {},
    pays = `It pays ${DAILY_TREATS} treats.`;
  return n ? `Today’s is ${n} by ${n}${KINDS[kind] ? ` and ${KINDS[kind]}` : ''}. ${pays}` : pays;
}
function dailyNote() {
  const days = E.streak(),
    streak = days ? (days === 1 ? 'Day one. ' : 'Days in a row. ') : '';
  if (isDailyDone()) return `${streak}Done for today. A new one comes tomorrow.`;
  if (!hasBegunDaily()) return streak + todaysBoard();
  return `${streak}${E.clockGoesOn(E.dayKey()) ? 'You have begun today’s, and its clock keeps running.' : 'Today’s is waiting for you.'}`;
}

/* ---------- Cards and Outfits ---------- */
const outfits = () => cards.outfits || { have: 0, all: 0 };
function packsNote() {
  const free = cards.free,
    packs = packsToBuy(),
    treats = formatNumber(cards.treats);
  if (free > 1) return `${free} free packs are waiting.`;
  if (free) return 'A free pack is waiting.';
  if (packs > 1) return `You have ${treats} treats, enough for ${formatNumber(packs)} packs.`;
  if (packs) return `You have ${treats} treats, enough for a pack.`;
  return `${counted(PACK_PRICE - cards.treats, 'more treat', 'more treats')} buy a pack of five.`;
}
function outfitsNote() {
  const { have, all } = outfits();
  if (!have) return 'You find outfits in card packs. They are rare.';
  return have < all ? `You have ${have} of ${all}. The rest are in card packs.` : 'She has every single one.';
}

/* ---------- Friends ---------- */
const canDuel = () => people.duels && !people.young();
/** What goes before everything else: [the words on the green button, what it opens], or null. */
function friendsNews() {
  const asks = people.on() ? people.me().asks : 0;
  if (asks) return [counted(asks, 'request'), () => openScreen('asks')];
  return lastWeek() ? ['Last week', () => openScreen('over', lastWeek())] : null;
}
function friendsWord() {
  if (!people.on()) return people.duels && !people.api ? '1v1' : 'Race';
  if (people.run && !friendsNews()) return people.run.big;
  const friends = people.me().pals,
    place = thisWeek()?.at;
  return friends > 0 ? (place ? nth(place) : friends) : 'Hi';
}
function raceNote(race) {
  if (!race) return 'A new race every week.';
  if (!race.at)
    return race.up ? `${race.up.name} is ahead. Solve a level to join in.` : 'A new week. The first points lead.';
  if (race.even) return `Level with ${race.even.name} this week.`;
  return race.up ? `${apart(race.up, race.me)} behind ${race.up.name} this week.` : 'You lead this week.';
}
function friendsNote() {
  const isOn = people.on(),
    { asks, pals } = people.me();
  if (isOn && asks) return `${counted(asks, 'player')} ${asks === 1 ? 'wants' : 'want'} to be friends.`;
  if (lastWeek()) return 'Last week is over. Tap to see how you did.';
  if (people.run && isOn) return people.run.note;
  if (people.awake && isOn) return `${people.awake} is awake. Tap 1v1 to race them.`;
  if (people.duels && !people.api) return 'Race on the same board, best of three.';
  if (!isOn) {
    if (people.young()) return TOO_YOUNG;
    return people.api ? 'Sign up for the leaderboard and races with friends.' : 'You need a connection for this one.';
  }
  if (pals < 1) return 'Send your link and race each other every week.';
  return raceNote(thisWeek());
}
const signUp = () =>
  goSignUp(
    () => openScreen('table'),
    () => goHome(POSTER.friends),
  );
function openFriends() {
  const news = friendsNews();
  if (news) return news[1]();
  // a race that waits is what the poster is about, and nothing else is there without a server
  if (people.duels && ((people.run && people.on()) || !people.api)) return openScreen('rivals');
  if (people.on()) return openScreen('asks');
  if (people.young()) return toast(TOO_YOUNG);
  return people.api ? signUp() : toast(NEEDS_CONNECTION);
}

/** From left to right. ui.home(i) opens one by its place. */
export const POSTERS = [
  {
    id: 'level',
    tab: 'Level',
    get ink() {
      return inkOfOutfit();
    },
    art: '<span data-worn></span>',
    hasRow: true,
    big: () => formatNumber(E.S.lvl + 1),
    word: () => `Level ${formatNumber(E.S.lvl + 1)}`,
    note: levelNote,
    press: () => (hasBegunLevel() ? 'Keep playing' : 'Play'),
    go: playFrom => playFrom(() => E.play()),
  },
  {
    id: 'daily',
    tab: 'Daily',
    ink: 'cobalt',
    art: `<span class="cat"><img src="${poseAddress('curl')}" alt="" loading="lazy"></span>`,
    big: () => E.streak() || 'New',
    word: () => 'Daily puzzle',
    note: dailyNote,
    hasRow: true,
    press: () => (isDailyDone() ? 'Calendar' : hasBegunDaily() ? 'Keep playing' : 'Play'),
    duo: [['Calendar', () => openScreen('month'), '', () => !isDailyDone()]],
    go: playFrom => (isDailyDone() ? openScreen('month') : playFrom(() => E.playDaily())),
  },
  {
    // the four modes of parts/mode-list.js side by side: each is a button of its own, see mode-bands.js
    id: 'modes',
    tab: 'Modes',
    ink: 'marigold',
    art: '',
    big: () => '',
    word: () => 'Modes',
    note: () => 'Four other ways to play.',
  },
  {
    id: 'cards',
    tab: 'Cards',
    ink: 'pink',
    art: `<span class="cat" data-hand></span>`,
    big: () => cards.set().have || 'Cards',
    word: () => 'My cards',
    note: () => `${cards.set().have} of ${cards.set().all} found. ${packsNote()}`,
    duo: [
      ['My cards', () => openScreen('album'), 'go'],
      ['Open a pack', () => openScreen('packs')],
    ],
    go: () => openScreen('packs'),
  },
  {
    id: 'outfits',
    tab: 'Outfits',
    ink: 'leaf',
    art: '<span class="pep" data-suit></span><span class="heads" data-heads></span>',
    big: () => outfits().have || 'Style',
    word: () => 'Her outfits',
    note: outfitsNote,
    duo: [
      ['Her outfits', () => openScreen('wardrobe'), 'go'],
      ['Open a pack', () => openScreen('packs')],
    ],
    go: () => openScreen('wardrobe'),
  },
  {
    id: 'friends',
    tab: 'Friends',
    ink: 'tomato',
    art: '<span class="cat crowd"></span><span class="trio" aria-hidden="true"></span>',
    big: friendsWord,
    word: () => 'Friends',
    note: friendsNote,
    // the poster opens what its words are about: requests, last week, a race that waits, and the page with the friends otherwise
    duo: [
      [() => friendsNews()?.[0] || '', () => friendsNews()?.[1](), 'go', () => !!friendsNews()],
      ['Leaderboard', () => (people.api ? openScreen('table') : toast(NEEDS_CONNECTION)), 'go'],
      ['1v1', () => openScreen('rivals'), '', canDuel],
    ],
    go: openFriends,
  },
];
