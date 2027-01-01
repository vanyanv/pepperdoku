// 1v1 against Pepper herself, for trying it out or when no friend is awake. It answers the way the server does (site/server/races.js), so duel.js can't tell them apart.
// Nothing leaves this device, and nothing is paid.
import { E } from '../../state/game.js';
import { colOf } from '../../rules/board-logic.js';
import { stuckAfter, stuckFor } from '../../rules/modes.js';

/** pace: how long she takes, next to somebody who plays every day. */
export const BOTS = [
  { id: 'p-sleepy', name: 'Sleepy Pepper', wear: 'pyjamas', pace: 1.9, note: 'Practice. Slow. Good for a first race.' },
  { id: 'p-awake', name: 'Awake Pepper', wear: 'bee', pace: 1.1, note: 'Practice. Medium speed.' },
  { id: 'p-zoomy', name: 'Zoomy Pepper', wear: 'racer', pace: 0.6, note: 'Practice. Very hard to beat.' },
];
const EACH = { 2: 4500, 3: 8000, 4: 13000 },
  COUNT = 3000,
  REST = 5000,
  now = () => performance.now(); // EACH: milliseconds for one Pepper on 8 by 8, by how hard the board is
let R = null,
  runs = 0;

/** When she finds each one, and where she guesses wrong: [ms, found?]. The first takes longest, the last ones come quickly. */
function plan(n, tier, pace) {
  const each = ((EACH[tier] * n) / 8) * pace * (0.8 + Math.random() * 0.4),
    w = Array.from({ length: n }, (_, i) => (1.7 - (1.3 * i) / (n - 1)) * (0.5 + Math.random())),
    k = (each * n) / w.reduce((a, b) => a + b),
    out = [];
  let t = 1500,
    slips = 0;
  w.forEach((v, i) => {
    t += v * k;
    if (i && i < n - 1 && Math.random() < 0.07) {
      out.push([t, false]);
      t += stuckFor(++slips, tier) + 500;
    }
    out.push([t, true]);
  });
  return out;
}
const view = () => {
  const r = R,
    t = now() - r.start,
    theirs = r.state === 'on' && r.plan ? r.plan.filter(p => p[0] <= t) : [],
    last = theirs.at(-1);
  return {
    ok: true,
    race: r.id,
    state: r.state,
    why: '',
    mine: true,
    practice: true,
    them: r.bot,
    n: r.n,
    tier: r.tier,
    round: r.round,
    wins: [...r.wins],
    won: r.won,
    log: [...r.log],
    ...(r.state === 'asked' && { left: 45000 - (now() - r.at) }),
    ...(r.state === 'on' && {
      left: -t,
      r: r.boards[r.round - 1].r,
      have: r.trail.length,
      trail: r.trail.map(m => [...m]),
      found: theirs.filter(p => p[1]).length,
      stuck:
        !!last &&
        t - last[0] <
          stuckAfter(
            theirs.map(p => p[1]),
            r.tier,
          ),
      away: 0,
      says: r.says && r.says.at <= now() ? r.says : null,
    }),
  };
};
function settle() {
  const r = R;
  if (r.state !== 'on') return;
  const mine = r.trail.filter(m => m[2]),
    me = mine.length === r.n ? mine.at(-1)[0] : Infinity,
    them = r.plan.at(-1)[0];
  if (Math.min(me, them) > now() - r.start) return;
  const won = me <= them ? 'me' : 'them';
  r.wins[won === 'me' ? 0 : 1]++;
  r.log.push({ me: me === Infinity ? null : me, them: won === 'me' ? null : Math.round(them), won });
  if (r.wins.includes(2)) {
    r.state = 'done';
    r.won = won;
  } else next(now() + REST + COUNT);
}
function next(start) {
  R.round++;
  R.start = start;
  R.trail = [];
  R.plan = plan(R.n, R.tier, R.bot.pace);
}

export const practice = {
  async raceask({ id, n, tier }) {
    const bot = BOTS.find(b => b.id === id),
      r = (R = {
        id: 'practice' + ++runs,
        bot,
        n,
        tier,
        state: 'asked',
        at: now(),
        round: 0,
        start: 0,
        wins: [0, 0],
        won: null,
        log: [],
        boards: [],
        trail: [],
        says: null,
      });
    (async () => {
      const wait = new Promise(f => setTimeout(f, 1600));
      for (let i = 0; i < 3; i++) r.boards.push(await E.quilt({ n, tier, seed: 'race' + Math.random() }));
      await wait;
      if (R === r && r.state === 'asked') {
        r.state = 'on';
        next(now() + COUNT + 1200);
      }
    })();
    return view();
  },
  async race({ race, round, from, moves = [], say }) {
    const r = R;
    if (r?.id !== race) throw Object.assign(new Error('That race is over.'), { no: true, told: true, status: 404 });
    if (r.state === 'on' && round === r.round)
      for (const [at, i] of moves.slice(r.trail.length - from))
        r.trail.push([at, i, colOf(r.boards[round - 1].s, (i / r.n) | 0) === i % r.n]);
    if (say) r.says = { what: Math.random() < 0.6 ? say : say === 'meow' ? 'hiss' : 'meow', at: now() + 900 };
    settle();
    return view();
  },
  async raceleave() {
    if (R) R.state = 'done';
    R = null;
    return { ok: true };
  },
};
