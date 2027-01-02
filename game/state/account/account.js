// Everything that needs the website's server: signing in, keeping progress on an account, the leaderboards, friends and reports.
// Data in, data out: the screens ask `people`, and get an answer or an error whose message can be shown as it is, see server-errors.js. The game never waits
// for any of it. Without the page's "pd-api" address there is no server, and playing goes on without one.
//
// This file only puts the parts together. Each part is a function that gets `account` and finds the others in it:
//   session.js, own-account.js  who plays here        server-calls.js, bot-check.js  asking the server
//   age-question.js, sign-in.js, account-news.js      coming and going, and what the server tells about the account
//   save-sync.js, merge-saves.js, synced-settings.js  the saved game        chest-seeds.js, packs-on-server.js  the collection
//   daily-on-server.js, level-points.js, leaderboards.js  scores           friends.js, friend-code.js, hidden-players.js  other players
//   send-reports.js, reports.js  players say what is wrong, and whoever looks after the game sees it
// A part may be called only once all of them are there. At its start it may take out of `account` what was put in before it.
//
// Events, all through E:
//   'people'   something the screens show has changed       'toast'    { text, ms }
//   'lapsed'   the account has signed this device out (the player has been told already)
//   'invite'   a friend's link was opened while the game is running
//   'timed'    the day whose time the server has corrected  'given'    places in the list of pieces that were given to the player
//   'chosen'   settings came from the account               'tools'    a level earns points now, so help has its price
import { E } from '../game.js';
import { META } from '../../config.js';
import { loadOnce } from '../../lib/load-once.js';
import { native } from '../../platform/iphone.js';
import { createAccountNews } from './account-news.js';
import { createAgeQuestion } from './age-question.js';
import { createBotCheck } from './bot-check.js';
import { createChestSeeds } from './chest-seeds.js';
import { createDailyOnServer } from './daily-on-server.js';
import { createFriendLink } from './friend-code.js';
import { createFriends } from './friends.js';
import { createHiddenPlayers } from './hidden-players.js';
import { createLeaderboards } from './leaderboards.js';
import { createLevelPoints } from './level-points.js';
import { createOwnAccount } from './own-account.js';
import { createPacksOnServer } from './packs-on-server.js';
import { createSaveSync } from './save-sync.js';
import { createSendReports } from './send-reports.js';
import { createServerCalls } from './server-calls.js';
import { messageOf } from './server-errors.js';
import { createSession, metaContent } from './session.js';
import { createSignIn } from './sign-in.js';
import { noted } from './synced-settings.js';

/** After the start, in milliseconds: nothing of this is in the way of the first picture. */
const ASK_PHONE_AT = 300,
  REFRESH_AT = 1500,
  ASK_FOR_SEEDS_AT = 2500;

function createParts() {
  const account = {};
  account.session = createSession();
  account.calls = createServerCalls(account);
  account.botCheck = createBotCheck();
  account.ownAccount = createOwnAccount(account);
  account.ageQuestion = createAgeQuestion(account);
  account.hiddenPlayers = createHiddenPlayers(account);
  account.friendLink = createFriendLink(account);
  account.friends = createFriends(account);
  account.daily = createDailyOnServer(account);
  account.levelPoints = createLevelPoints(account);
  account.saveSync = createSaveSync(account);
  account.chestSeeds = createChestSeeds(account);
  account.packs = createPacksOnServer(account);
  account.accountNews = createAccountNews(account);
  account.signIn = createSignIn(account);
  account.leaderboards = createLeaderboards(account);
  account.sendReports = createSendReports(account);
  // only the account that looks after the leaderboard ever needs it
  account.loadReview = loadOnce(async () => (await import('./reports.js')).createReview(account));
  return account;
}

/** Hands in what waits, and keeps up with what the browser and the game say. */
function listen(account) {
  const { session, ownAccount, ageQuestion, daily, levelPoints, saveSync, chestSeeds, packs, accountNews } = account;
  function askForSeeds() {
    chestSeeds.askIfNeeded();
    packs.askIfNeeded();
  }
  function sendAll() {
    daily.handIn();
    askForSeeds();
    if (!session.isOn()) return;
    levelPoints.count();
    saveSync.sync();
  }
  account.friendLink.listen();
  addEventListener('online', sendAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sendAll();
    else accountNews.refresh();
  });
  E.on('adopt', ownAccount.tellScreens);
  E.on('saved', () => {
    if (session.isOn() && noted(E.S)) saveSync.progressChanged();
  });
  ownAccount.remember();
  const isSettled = () => session.isOn() || ageQuestion.isAnswered();
  if (native.app && !isSettled())
    setTimeout(() => {
      if (!isSettled()) ageQuestion.askPhone(true);
    }, ASK_PHONE_AT);
  setTimeout(accountNews.refresh, REFRESH_AT);
  setTimeout(askForSeeds, ASK_FOR_SEEDS_AT);
}

/** What the rest of the game may use, by the names the screens and the tests know. */
function createPeople() {
  const account = createParts();
  const { session, calls, ownAccount, ageQuestion, hiddenPlayers, friends, friendLink, daily, levelPoints } = account,
    { saveSync, chestSeeds, packs, accountNews, signIn, leaderboards, sendReports, loadReview } = account;
  if (session.isThere) listen(account);

  return {
    /* who plays here. api: there is a server. duels: 1v1 is there, not in builds made with DUEL=0 */
    api: session.isThere,
    duels: !!metaContent(META.duels),
    on: session.isOn,
    young: session.isYoung,
    me: ownAccount.facts,
    lend: ownAccount.lendOutfits,
    /** What to show for an error. */
    why: messageOf,

    /* signing in and out */
    entry: ageQuestion.firstStep,
    prepare: ageQuestion.prepare,
    age: ageQuestion.answer,
    sendCode: signIn.sendCode,
    wait: signIn.secondsToWait,
    enterCode: signIn.enterCode,
    setName: signIn.setName,
    signOut: signIn.signOut,
    signOutOthers: signIn.signOutOthers,
    erase: signIn.deleteAccount,
    recall: accountNews.recall,
    refresh: accountNews.refresh,
    /** Everything here is erased, so the server forgets this guest, too. */
    forget: () => E.S.me.key && calls.board({ do: 'leave' }).catch(() => {}),

    /* the leaderboards */
    standings: leaderboards.standings,
    week: leaderboards.week,
    tally: leaderboards.addPoints,
    book: leaderboards.playerPage,
    waiting: levelPoints.waiting,

    /* other players. show: no longer hidden */
    hide: hiddenPlayers.hide,
    show: hiddenPlayers.show,
    hiddenNames: hiddenPlayers.names,
    pals: friends.fetchList,
    known: friends.known,
    is: friends.relationTo,
    ask: friends.ask,
    answer: friends.answer,
    drop: friends.drop,
    takeBack: friends.takeBack,
    refuse: friends.refuse,
    takeNoBack: friends.takeNoBack,
    leavePage: friends.leavePage,
    // for friend-news.js, which says what is new among them
    idOf: hiddenPlayers.idOf,
    loadPals: friends.load,
    countPals: async () => calls.board({ do: 'asks' }),
    setShy: friends.setShy,
    setClosed: friends.setClosed,
    newLink: friendLink.renew,
    linked: () => session.isThere && friendLink.isOpened(),
    invited: async () => (session.isThere ? friendLink.whoInvites() : null),
    accept: friendLink.accept,
    decline: friendLink.decline,
    /** 1v1 and Hardcore: one question, by its name on the server. */
    race: (what, body) => calls.board({ do: what, ...body }),
    /** The friends with their 1v1 scores, from duel.js. */
    races: null,

    /* something is wrong, and looking after it */
    report: (name, what) => sendReports.reportPlayer(name, what),
    trouble: sendReports.reportTrouble,
    review: async () => (await loadReview()).review(),
    judge: async act => (await loadReview()).judge(act),

    /* what the engine tells and asks while somebody plays, see game.js */
    dealt: daily.isDealt,
    deal: daily.deal,
    begin: daily.begin,
    tell: daily.tellMoves,
    post: daily.handIn,
    watch: levelPoints.open,
    scores: levelPoints.counts,
    solved: levelPoints.solved,
    changed: saveSync.progressChanged,

    /* the collection */
    fill: chestSeeds.ask,
    packs: packs.ask,
    step: packs.takeStep,
    /** Whether there are treats enough for a chest, so its seeds are worth fetching. */
    set full(isEnough) {
      chestSeeds.decideBy(isEnough);
    },
  };
}
export const people = createPeople();
