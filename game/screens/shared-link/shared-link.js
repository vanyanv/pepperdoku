// What a shared link opens: the card or outfit it is about, or the same board to beat. Only loaded for somebody who comes with such a link.
// Anybody can type an address, so only known ids and numbers in a sane range count. Everything else opens the game as always.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { LOOKS, item, kin } from '../../data/pieces.js';
import { INKS, bigCard, kindOf, tight } from '../album/album.js';
import { WAYS } from '../../parts/mode-list.js';
import { clock, dayTime } from '../../rules/points.js';
import * as ui from '../../ui/screens.js';
const { VIEW, each, go, home, pep, some } = ui;

const FIRST = '2026-01-05',
  num = n => n.toLocaleString('en-US'),
  today = () => E.dayKey(),
  said = day => new Date(day + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
/** Somebody who hasn't found her once. The first lesson comes before everything else. */
const fresh = () => !E.S.lvl && !E.S.naps && !Object.keys(E.S.daily).length;
const real = day => {
  const d = new Date(day + 'T12:00Z');
  return /^\d{4}-\d\d-\d\d$/.test(day) && !isNaN(d) && d.toISOString().slice(0, 10) === day;
};
/** '#see=level.342.68' without its start: { id, n, s }, or { thing } for a card or an outfit. Null when it is nothing we know. */
export function parse(to) {
  const [id, ...l] = String(to).split('.'),
    n = (t, most) => (t == null ? 0 : /^[1-9]\d{0,5}$/.test(t) && +t <= most ? +t : NaN),
    out = o => (Object.values(o).some(Number.isNaN) ? null : { id, ...o }),
    DAY = 86399;
  if (id === 'daily' && l.length < 3) {
    const day = l[0] ?? today();
    return real(day) && day >= FIRST && day <= E.dayKey(new Date(Date.now() + 864e5))
      ? out({ day, s: n(l[1], DAY) })
      : null;
  }
  if (id === 'level' && l.length && l.length < 3) return out({ n: n(l[0], 99999), s: n(l[1], DAY) });
  if (/^(rush|hardcore)$/.test(id) && l.length < 2) return out({ n: n(l[0], 999) });
  if (l.length) return null;
  if (/^(endless|secret)$/.test(id)) return { id };
  if (id === 'duel') return people.duels && !people.young() ? { id } : null;
  if (/^(week|month)$/.test(id)) return people.api && !people.young() ? { id } : null;
  const t = item(id);
  return !t || (t.pack < 0 && !(t.by && (cards.prizes || cards.own(id))))
    ? null
    : kin(t)
      ? { id: 'secret' }
      : { id, thing: t };
}

/** The first level, started the way the hello does. The hello counts as read, or the letter would come after it. */
const first = async () => {
    const m = await ui.need('tour');
    if (!m) return;
    (await ui.lazy('news')).read();
    m.start();
  },
  FIND = () => ['Play', first, 'go'];
/** The way out. Somebody new hasn't been greeted yet. */
const leave = i => {
    if (!fresh()) return home(i);
    ui.lazy('news').then(
      m => {
        m.read();
        go('hello');
      },
      () => home(),
    );
  },
  back = () => leave();
const onward = () => [`Play level ${num(E.S.lvl + 1)}`, () => E.play(), 'go'];

/* ---------- a card or an outfit ---------- */
function thing(t, to) {
  const own = cards.own(t.id),
    won = t.pack < 0,
    it = t.outfit ? 'it' : 'her',
    kind = `${kindOf(t)}, ${won ? 'won by playing' : `${LOOKS[t.pack].name} pack`}.`,
    known = own || !won || cards.prizes,
    again = () => go('shared', to);
  const find = ['Find it in packs', () => go('packs', t.pack, again)],
    wear = ['Try it on', () => go('wardrobe', t.id)],
    see = ['See it in my cards', () => go('one', t.id, again)],
    play = ['Go play', () => home(0)],
    main = ([a, b]) => [a, b, 'go'];
  return {
    ink: INKS[t.r],
    title: t.name,
    word: own ? 'Yours too' : 'Look!',
    note: fresh()
      ? `${kind} Pepper hides on every board. Find her, and playing brings you cards like this.`
      : `${kind}${own ? ` You have ${it} too.` : won && known ? ` ${t.by}, and ${t.outfit ? 'it’s' : 'she’s'} yours.` : ` You don’t have ${it} yet.`}`,
    acts: fresh()
      ? [FIND()]
      : !known
        ? [main(play)]
        : t.outfit
          ? [main(wear), ...(own ? [['My card', see[1]]] : won ? [] : [find])]
          : [main(own ? see : won ? play : find)],
  };
}
const hush = () => ({
  ink: 'pink',
  title: 'A family card',
  word: 'Family!',
  note: `Somebody found one of Pepper’s family, the rarest cards there are. ${fresh() ? 'Pepper hides on every board. Find her, and playing brings you cards.' : 'They hide in every pack.'}`,
  acts: [fresh() ? FIND() : ['Open a pack', () => go('packs'), 'go']],
});

/* ---------- something to beat ---------- */
const WHO = () => (people.young() ? 'Somebody' : 'A friend'),
  apart = (a, b) => {
    const d = Math.abs(a - b);
    return d < 60 ? some(d, 'second') : clock(d * 1000);
  };
/** big: what stands on the poster. what: what the sender did. then: what is said about it to somebody who plays already. */
const DARE = {
  daily({ day, s }) {
    const now = day === today(),
      at = now ? 'today’s board' : `the board of ${said(day)}`,
      t = clock(s * 1000),
      what = s ? `${WHO()} found her in ${t} on ${at}.` : `${WHO()} sent you ${at}.`;
    if (day > today())
      return {
        ink: 'cobalt',
        big: s ? t : 'Soon',
        title: 'Tomorrow',
        what,
        then: 'That one opens for you at midnight.',
        acts: [onward()],
      };
    const d = E.S.daily[day],
      ms = d ? dayTime(day, d) : E.S.late[day]?.ms,
      mine = Math.floor(ms / 1000);
    if (ms > 0)
      return {
        ink: 'cobalt',
        big: clock(ms),
        title: !s ? 'Found her' : mine < s ? 'You win' : mine > s ? 'Not this time' : 'A tie',
        what: '',
        then: `You found her in ${clock(ms)} on ${at}.${s ? ` ${WHO()} took ${t}${mine === s ? ', too' : `, ${apart(mine, s)} ${mine < s ? 'more' : 'less'}`}.` : ''}`,
        acts: [
          onward(),
          now && people.api
            ? ['Leaderboard', () => go('table', 'day')]
            : ['Calendar', () => go('month', day.slice(0, 7))],
        ],
      };
    return {
      ink: 'cobalt',
      big: s ? t : 'Daily',
      title: s ? 'Beat that?' : 'Your turn',
      what,
      then: s ? 'Can you beat it?' : 'How fast are you?',
      acts: [
        [
          E.S.cur[now ? 'd' : 'l' + day]?.id === day ? 'Keep playing' : now ? 'Play today’s' : 'Play that day',
          () => (now ? E.playDaily() : E.playLate(day)),
          'go',
        ],
      ],
    };
  },
  level({ n, s }) {
    const i = n - 1,
      t = clock(s * 1000),
      what = s ? `${WHO()} solved level ${num(n)} in ${t}.` : `${WHO()} sent you level ${num(n)}.`,
      best = E.S.best[i],
      mine = Math.floor(best / 1000),
      big = s ? t : num(n);
    if (i > E.S.lvl)
      return {
        ink: 'tomato',
        big,
        title: 'Not yet',
        what,
        then: `Everybody starts at level 1, and they open one by one. You’re at ${num(E.S.lvl + 1)}.`,
        acts: [onward()],
      };
    return {
      ink: 'tomato',
      big,
      title: !s || !(best > 0) || mine > s ? 'Beat that?' : mine < s ? 'You win' : 'A tie',
      what,
      then:
        best > 0
          ? `Your best is ${clock(best)}${s && mine < s ? `, ${apart(mine, s)} less` : ''}.${s && mine > s ? ' Can you beat it?' : ''}`
          : 'Can you beat it?',
      acts: [[`Play level ${num(n)}`, () => E.play(i), 'go']],
    };
  },
  rush({ n }) {
    const b = E.S.rush.best;
    return {
      ink: 'marigold',
      big: n ? num(n) : 'Rush',
      title: n && b > n ? 'You win' : 'Beat that?',
      what: n ? `${WHO()} did ${some(n, 'board')} in one Rush.` : `${WHO()} plays Pepper Rush.`,
      then: b ? `Your best is ${num(b)}.` : 'Three minutes. How many can you do?',
      acts: [['Start Rush', () => WAYS.find(w => w.id === 'rush').go(), 'go']],
    };
  },
  hardcore({ n }) {
    const h = E.S.hard,
      b = Math.max(h.ever.boards || 0, h.best || 0);
    return {
      ink: 'hardcore',
      big: n ? num(n) : 'One life',
      title: n && b > n ? 'You win' : 'Go further?',
      what: n ? `${WHO()} cleared ${some(n, 'board')} with one life.` : `${WHO()} plays Hardcore, with one life.`,
      then: b ? `Your best is ${num(b)}.` : 'One wrong guess ends it. How far do you get?',
      acts: [['Try Hardcore', () => go('hardcore'), 'go']],
    };
  },
  endless: () => ({
    ink: 'pink',
    big: 'Endless',
    title: 'No end in sight',
    what: 'Boards of any size, and never the same one.',
    then: 'Which one do you pick?',
    acts: [['Pick a board', () => go('endless'), 'go']],
  }),
  duel: () => ({
    ink: 'leaf',
    big: '1v1',
    title: 'Up for a race?',
    what: 'The same board at the same moment. Whoever finds every Pepper first wins.',
    then: '',
    acts: [['Who’s up?', () => go('rivals'), 'go']],
  }),
  week: () => ({
    ink: 'violet',
    big: 'Points',
    title: 'And you?',
    what: 'Every board you solve brings points.',
    then: 'See who is ahead this week.',
    acts: [['Leaderboard', () => go('table', 'best'), 'go']],
  }),
};
DARE.month = () => ({ ...DARE.week(), ink: 'cobalt' });

/* ---------- the screen ---------- */
let now = '',
  was = '';
const facts = to => {
  const id = to.split('.')[0];
  return [fresh(), cards.own(id), cards.prizes, people.young(), E.S.lvl].join();
};
VIEW.shared = (to = '') => {
  const w = parse(to);
  if (!w) {
    queueMicrotask(back);
    return null;
  }
  now = to;
  was = facts(to);
  if (fresh()) ui.lazy('tour').catch(() => {}); // so the first level is quick
  if (w.thing || w.id === 'secret') {
    const v = w.thing ? thing(w.thing, to) : hush();
    return {
      ...v,
      back,
      body: `<span class="fit rword"><span>${v.word}</span></span><div class="deal">${w.thing ? '' : '<div class="place big r6" role="img" aria-label="A family card"><b>?</b><span>Who is it?</span></div>'}</div>`,
      wire: s => {
        if (w.thing) s.querySelector('.deal').replaceChildren(bigCard(w.id));
        else tight(s);
      },
    };
  }
  const d = DARE[w.id](w),
    acts = fresh() ? [FIND()] : d.acts;
  return {
    ink: d.ink,
    cls: 'hello',
    title: fresh() ? 'Your turn' : d.title,
    note: fresh() ? `${d.what} Learn it on one small board, then it’s your turn.` : `${d.what} ${d.then}`.trim(),
    back,
    acts,
    body: `<button class="poster" aria-label="${acts[0][0]}"><span class="fit"><span>${d.big}</span></span>${fresh() ? pep('none') : pep()}</button>`,
    wire: s =>
      each(s, '.poster', () => {
        ui.feel('light', 1);
        acts[0][1]();
      }),
  };
};
/** Shows what a link is about. False when that is nothing, and then the game starts as always. */
export function open(to) {
  if (!parse(to)) return false;
  go('shared', to);
  return true;
}
ui.onShow(() => {
  if (ui.cur.id !== 'shared') now = '';
});
E.on('adopt', () => {
  if (now) go('shared', now);
}); // the account this browser forgot came back meanwhile: the same thing, for the player it is now
for (const e of ['cards', 'people'])
  E.on(e, () => {
    if (now && ui.cur.id === 'shared' && ui.$('#sheet').hidden && facts(now) !== was) go('shared', now);
  });
