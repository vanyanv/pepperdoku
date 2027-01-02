// The poster after a solved board: level, daily, missed day or endless.
import { MODE_TREATS_A_DAY } from '../../rules/packs/treats.js';
import { formatClock } from '../../lib/dates.js';
import { counted, formatNumber } from '../../lib/numbers.js';
import { dayTime } from '../../rules/points.js';
import { nth } from '../../rules/ranks.js';
import { native } from '../../platform/iphone.js';
import { audio } from '../../sound/game-sounds.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { LEARN, early, fresh, page } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { heard, meet } from '../../parts/mode-list.js';
import { postcard } from '../../parts/share-picture.js';
import { gave, later, news, newsTag, wireNews, wireTreats } from '../../parts/treat-row.js';
import { earned, offer } from '../../board/after-board.js';
import { ownInk } from '../../board/board-cloth.js';
import { playScreen } from '../../board/board-markup.js';
import { view } from '../../board/board-state.js';
import { layOut, layoutKey } from '../../board/layout-ahead.js';
import { leave, useWholeWindow } from './play-window.js';
import { countedRun, shareCard, shareLink, shareText } from './share-texts.js';

const naps = () => {
  const k = cards.dailies || 0;
  return k % 7 || (k && E.S.daily[E.dayKey()] ? 7 : 0);
};

/** A place gained among your friends with these points. Counted here, the server says the same a moment later. */
function gained(d) {
  const w = d.counts ? people.tally(d.points) : null;
  if (!w || w.held || !d.points) return '';
  const at = p => 1 + w.pals.filter(r => r.points > p).length,
    now = at(w.points);
  return now < at(w.points - d.points) ? `+${counted(d.points, 'point')}. You’re ${nth(now)} this week` : '';
}

const canJoin = () => !!people.api && !people.on() && !people.young() && navigator.onLine !== false;

/** Somebody who is still learning isn't asked to sign up before level 8. */
const FIRST = () => (E.S.intro ? 8 : 3);

/** Pepper asks once, after level 3 or 8, and never on the day she already asked about a card. True when she does. */
function joins(next) {
  const j = E.S.join;
  if (!canJoin() || j.lvl || E.S.lvl < FIRST() || j.day === E.dayKey()) return false;
  j.lvl = true;
  E.save();
  ui.go('guard', 'level', next);
  return true;
}

/** "1 mistake, 1 hint." */
const helpInWords = d => {
  const l = [
    [d.misses, 'mistake'],
    [d.hints, 'hint'],
    [d.finds, 'find'],
  ]
    .filter(a => a[0] > 0)
    .map(a => counted(...a));
  if (d.losses && l.length) l[0] += ' in all';
  /* the tries before this one count, too */ return l.length ? `${l.join(', ')}.` : '';
};

/** Writes the time on the poster again: the server may have added to it a moment later. */
let retime = null;

E.on('timed', id => retime?.(id));

export function showWon(d) {
  const mine = d.mode === 'j' && d.first,
    lvl = E.S.lvl,
    first = mine && (E.S.intro ? d.id === 2 && !!cards.can(0) : d.id === 0 && cards.free > 0),
    calmly = mine && early(6),
    came = mine && fresh(),
    day = d.mode === 'd',
    paid = d.treats || 0,
    ask = mine && canJoin() && !E.S.join.lvl && lvl >= FIRST() && E.S.join.day !== E.dayKey();
  const ink = ownInk() === 'marigold' ? 'cobalt' : 'marigold',
    hit = mine && lvl % 50 === 0 && d.id === lvl - 1;
  const lasted = () => (day && !d.again ? countedRun(d).time : (d.time ?? d.ms)),
    took = () => formatClock(lasted()); // the time that counts. The server may add to it a moment later
  /** How it came about, or which one counts when this wasn't the first. */
  const extra = () => {
    if (d.again && (day || (d.mode === 'l' && E.S.daily[d.id])))
      return `Your first try counts: ${formatClock(countedRun(d).time)}.`;
    const add = d.added || 0,
      off = Math.floor(lasted() / 1000) - Math.floor((d.ms + add) / 1000),
      l = [
        `${formatClock(d.ms)} played`,
        add && `${formatClock(add)} added`,
        off > 0 && `${formatClock(off * 1000)} away`,
      ].filter(Boolean);
    return l.length > 1 ? `${l.join(', ')}.` : '';
  };
  const up = gained(d),
    told = later();
  if (d.pic != null) told.pic = d.pic;
  if (d.best && d.mode === 'j') told.best = d.id;
  if (d.earn && !early(LEARN)) gave(d.earn);
  if (!ui.moves.on || !ui.wide.matches) useWholeWindow(false);
  /* else the window stays wide until the next screen: win-moment.js */ if (first)
    return ui.end({
      ink: 'marigold',
      art: ui.cheer(),
      numb: ui.HIGH,
      big: E.S.intro ? 'Yay' : formatClock(d.ms),
      word: 'You did it',
      note: 'She left you something.',
      main: 'See what',
      go: () => ui.go('gift'),
      tabs: [],
      back: () => ui.go('gift'),
    });
  const lead = innerWidth < 300 && ui.app.classList.contains('large') ? 'Level' : 'Play level',
    next = {
      j: () => E.play(d.id + 1),
      d: () => E.play(lvl),
      l: () => {
        E.quit();
        ui.go('month');
      },
      e: () => E.playEndless(true),
    }[d.mode],
    main = {
      j: `${lead} ${formatNumber(d.id + 2)}`,
      d: `${lead} ${formatNumber(lvl + 1)}`,
      l: 'Calendar',
      e: 'Another board',
    }[d.mode];
  const onward = () => {
      if (mine && joins(next)) return;
      next();
    },
    away = () => {
      const i = day || d.mode === 'l' ? 1 : d.mode === 'e' ? 2 : 0;
      if (mine && joins(() => leave(i))) return;
      leave(i);
    };
  const tight = ui.land.matches && innerHeight < 480 && ui.app.classList.contains('large'); // large words beside the picture on a phone on its side: one short line
  const bits = () =>
    tight
      ? [extra() || (day && d.seventh ? 'Seven daily puzzles!' : paid ? `${counted(paid, 'treat')}.` : '')].filter(
          Boolean,
        )
      : [
          extra(),
          d.mended ? `Streak mended: ${counted(d.mended, 'day')} in a row.` : '',
          day ? '' : d.perfect ? 'No mistakes, no hints.' : helpInWords(d),
          day && k > 1 ? `${k} days in a row.` : '',
          day && d.seventh
            ? 'Seven daily puzzles! That brings 60 extra treats.'
            : day && paid
              ? `${counted(7 - (naps() % 7), 'more daily puzzle')} for 60 extra treats.`
              : paid
                ? `${counted(paid, 'treat')} for ${d.big ? 'a big one' : d.hard ? 'a hard one' : 'you'}.${mine && early(6) ? ' Treats open card packs.' : ''}`
                : (!mine && d.mode !== 'e') || !page('cards')
                  ? ''
                  : (cards.today || 0) >= MODE_TREATS_A_DAY
                    ? 'No more treats from boards today.'
                    : 'No treats for this one.',
          d.away ? 'Offline, so no leaderboard points.' : '',
        ].filter(Boolean);
  const k = day ? E.streak() : 0,
    mend = day && E.mend(),
    past = day
      ? Object.entries(E.S.daily)
          .filter(([id, v]) => id !== d.id && v?.ms > 0)
          .sort()
          .slice(-30)
          .map(([id, v]) => dayTime(id, v))
          .sort((a, b) => a - b)
      : [],
    usual = past.length > 2 ? past[past.length >> 1] : 0,
    than = () =>
      lasted() < usual ? `Faster than your usual ${formatClock(usual)}` : `Your usual is ${formatClock(usual)}`;
  const friends = day && people.on() && people.me().pals > 0; // your place among them takes the server a moment
  const way = mine && !ask && !came && !calmly && !(canJoin() && lvl % 10 === 0) && meet(); // one more way to play, on a day with room for it
  const leaveTo = fn => () => {
      E.quit();
      view.game = null;
      fn();
    },
    music =
      mine && lvl > (E.S.intro ? 5 : 2) && lvl < (E.S.intro ? 10 : 7) && !E.S.set.music && !E.S.set.offered && !ask;
  const pic = E.PICS[told.pic],
    tale =
      calmly && !came
        ? null
        : news([
            // one thing at a time: a new page, a place gained, a new picture, a best time, another way to play. A picture and a best time wait for the next win
            came && [came[0], leaveTo(() => ui.home({ daily: 1, outfits: 4, friends: 5 }[came[1]]))],
            up && [up, leaveTo(() => ui.go('table'))],
            mend && [`Mend your streak: ${mend.days} days`, leaveTo(() => ui.go('month'))], // only today
            friends && ['Today’s ranking', leaveTo(() => ui.go('table', 'day'))],
            pic && [`New picture: ${pic[1]}`, leaveTo(() => ui.go('pictures', E.PICS.indexOf(pic))), 'pic'],
            d.mode === 'j' && d.best
              ? ['New best time', null, 'best']
              : told.best >= 0 && [`New best time on level ${formatNumber(told.best + 1)}`, null, 'best'],
            way && [way.hey, leaveTo(() => way.go()), 'way'],
            !ask &&
              canJoin() &&
              (day || (mine && (lvl === 3 || lvl % 10 === 0))) && [
                'Sign up to keep this',
                () => ui.go('guard', 'level', () => leave(day ? 1 : 0)),
              ],
            day &&
              people.api && [
                people.on() ? 'Today’s ranking' : 'See today’s ranking',
                leaveTo(() => ui.go('table', 'day')),
              ],
            music && [
              'Play with music',
              b => {
                E.S.set.music = true;
                E.save();
                audio.setMusic(true);
                b.textContent = 'Music is on';
                b.disabled = true;
              },
              'stay',
            ],
            usual && lasted() < usual && [than()],
          ]);
  if (tale?.[2] === 'pic') told.pic = -1;
  if (tale?.[2] === 'best') told.best = -1;
  if (tale?.[2] === 'stay') E.S.set.offered = true;
  E.save();
  const cheers = hit ? `${formatNumber(lvl)} levels` : d.perfect ? 'Perfect paws' : 'Found them',
    note = () =>
      calmly && lvl < 3
        ? lvl === 1
          ? 'You know every rule now. Try the next one alone.'
          : 'One more level, and Pepper has a present for you.'
        : bits().join(' ') || 'Every Pepper is awake.';
  let card = null;
  const picture = () => (card ??= postcard(shareCard(d, ink, hit)));
  const s = ui.end({
    ink,
    art: ui.cheer(),
    numb: ui.HIGH,
    big: calmly ? 'Yay' : took(),
    word: calmly ? 'You found them all' : cheers,
    note: note(),
    main,
    extra: earned(paid) + newsTag(tale),
    go: onward,
    back: away,
    tabs: calmly
      ? [['Home', away]]
      : [
          ['Share', () => picture().send(shareText(d, hit), shareLink(d))],
          ['Home', away],
        ],
  });
  if (!calmly) offer(s, picture);
  const poster = s.firstChild;
  retime = id => {
    // the server has added the time away: the poster and what is shared say it, too
    if (id !== d.id || !day || s.firstChild !== poster) return;
    card = null;
    if (d.again) return;
    const f = poster.querySelector('.fit');
    const was = f.textContent,
      b = s.querySelector('.poster'),
      l = [...s.querySelectorAll('.extras span')].find(e => /your usual/i.test(e.textContent)),
      i = s.querySelector('.slab i'),
      old = i.textContent;
    ui.fit(f, took());
    i.textContent = note();
    b.setAttribute('aria-label', b.getAttribute('aria-label').replace(was, took()).replace(old, i.textContent));
    if (l) l.textContent = than();
    ui.roomy(s);
  };
  if (tale?.[2] === 'way') heard(way); // not when something else was told
  if (friends)
    people.standings('day', true).then(
      ({ rows }) => {
        const l = rows.filter(r => r.rank),
          me = l.find(r => r.me),
          b = tale?.[0] === 'Today’s ranking' && s.querySelector('[data-news] span');
        if (me && l.length > 1 && b && ui.cur === s) b.textContent = `${nth(me.rank)} of ${l.length} friends today`;
      },
      () => {},
    );
  if (d.mode === 'j' || day) {
    const g = view.game,
      here = () => ui.cur === s && view.game === g;
    let done = false;
    const coming = () => {
      const lv = !done && here() && playScreen.hidden && E.peek(day ? lvl : d.id + 1);
      if (lv) {
        done = true;
        layOut(lv, layoutKey(lv), ownInk(), here, 'j', day ? lvl : d.id + 1);
      }
    };
    setTimeout(coming, 1700);
    s.addEventListener('pointerdown', () => setTimeout(coming, 30), { once: true, passive: true });
  } // the next level, laid out behind the poster like the first one behind the home screen: once the poster stands still, or while a faster finger is still down
  wireTreats(s, [main, onward]);
  wireNews(s, tale);
  d.perfect && s.classList.add('perfect');
  [...Array(Math.min(3, d.stars || 0))].forEach((_, i) =>
    setTimeout(() => audio.play('star', { step: i }), 170 + i * 140),
  );
  if (tale?.[2] === 'pic') setTimeout(() => audio.play('unlock'), 700);
  if (native.app && mine && d.perfect && !ask && lvl >= 15 && E.S.set.rated !== E.VERSION)
    setTimeout(() => {
      if (ui.cur !== s || document.hidden) return;
      E.S.set.rated = E.VERSION;
      E.save();
      native.review();
    }, 1600); // once a version, when things went well. Apple decides whether it shows
}
