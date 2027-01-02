// The leaderboards, this week among friends, and the pages of other players.
import { E } from '../game.js';
import { refusal, SIGNED_OUT } from './server-errors.js';

export function createLeaderboards(account) {
  const { session, calls, hiddenPlayers, ownAccount } = account;
  let lastWeek = null; // what week() answers, with who it belongs to

  const isVisible = row => row.me || !hiddenPlayers.isHidden(row.name);
  const myRow = (answer, rows) => answer.me || rows.find(row => row.me);

  /** What a list says beside what the screen asked for. */
  function learnFrom(answer, { span, ofFriends, day, rows, isSame }) {
    if (session.isOn() && isSame) {
      if (!answer.me) account.accountNews.refresh();
      if (span === 'all' && !ofFriends) {
        E.S.acct.rank = answer.me?.rank || 0;
        ownAccount.tellScreens();
      }
    }
    if (span === 'best' && ofFriends && session.isOn() && isSame) {
      const me = myRow(answer, rows);
      lastWeek = {
        who: E.S.acct.email,
        ends: answer.ends || 0,
        held: !!me?.held,
        points: me?.points || 0,
        pals: rows.filter(row => !row.me),
      };
    }
    if (span === 'day' && isSame) account.daily.takeTime(day, myRow(answer, rows)?.total);
  }

  /**
   * span: 'best' this week, 'day' today, 'hard' Hardcore, 'all', or 'last' for how last week ended among friends.
   * Answers { rows, me, of, near, ends, day, off }: me is null when not on it, and me.held when Pepper is double-checking.
   * Rows have points (which decide) and perfect. On a day they have total too, extra (what was added to it) and perfect as yes or no, and friends who
   * haven't played have no total. rank is null for whoever has nothing yet.
   * near: whoever is right above and below you, when the list ends before your place. ends: when the week is over. off: today's time stayed on this device.
   */
  async function standings(span = 'best', ofFriends = false) {
    const day = E.dayKey();
    if (ofFriends && (!session.isOn() || session.isYoung()))
      return { rows: [], me: null, of: 0, near: [], ends: 0, off: false };
    const stamp = session.stamp();
    if (E.S.post.id) await account.daily.handIn();
    if (session.isOn() && Object.keys(E.S.wins).length) await account.levelPoints.count();
    if (ofFriends && !session.isOn()) throw refusal(SIGNED_OUT, { status: 401 });
    const answer = await calls.read(`day=${day}&span=${span}&v=2${ofFriends ? '&of=friends' : ''}`),
      near = answer.near || [],
      isSame = stamp === session.stamp();
    if (isSame) hiddenPlayers.learn([...answer.rows, ...near].filter(row => !row.me).map(row => [row.name, row.id]));
    const rows = answer.rows.filter(isVisible);
    learnFrom(answer, { span, ofFriends, day, rows, isSame });
    return {
      day,
      rows,
      me: answer.me || null,
      of: answer.of || 0,
      near: near.filter(isVisible),
      ends: answer.ends || 0,
      off: span === 'day' && !!E.S.daily[day]?.off,
    };
  }

  /** Your week so far and your friends', as last heard: { points, pals, held, ends }, or null. */
  function week() {
    const isMine = session.isOn() && lastWeek && lastWeek.who === E.S.acct.email;
    return isMine && (!lastWeek.ends || Date.now() < lastWeek.ends) ? lastWeek : null;
  }

  return {
    standings,
    week,
    /** A board was finished: what the server will say in a moment, so the poster after it needn't wait. */
    addPoints(points) {
      const mine = week();
      if (!mine) return null;
      mine.points += points;
      return mine;
    },
    /** Another player's page: { name, how, rank, points, levels, naps, rush, streak, own, shiny, fav }. as: your own page the way a 'friend' or 'anybody' gets it. */
    playerPage: (name, as = '') => calls.read(`book=${encodeURIComponent(name)}${as && `&as=${as}`}`),
  };
}
