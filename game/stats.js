// How a player is doing, in Pepper's words: her title for them, the paw that fills up with perfect solves, their totals, daily naps and quickest times.
// Another player's page shows the title, the paw and the totals. Daily and quickest times stay private.
import { TITLES, longest, nextTitle, titleOf } from './ranks.js';

const PADS = '<path d="M100 82c28 0 56 36 56 64 0 20-15 30-31 30-10 0-15-4-25-4s-15 4-25 4c-16 0-31-10-31-30 0-28 28-64 56-64z"/><ellipse cx="26" cy="83" rx="20" ry="27" transform="rotate(-24 26 83)"/><ellipse cx="70" cy="38" rx="22" ry="31" transform="rotate(-8 70 38)"/><ellipse cx="130" cy="38" rx="22" ry="31" transform="rotate(8 130 38)"/><ellipse cx="174" cy="83" rx="20" ry="27" transform="rotate(24 174 83)"/>';
const num = n => (n || 0).toLocaleString('en-US'), COLORS = ['#f57c6e', '#7fcbed', '#bfda4b', '#f9d44c', '#ab9df0', '#7ed6a5', '#f7aecb'];
const SIZES = '5556666666777777777777777777777788878888788887888'; // the boards of levels 1 to 49: their best times are older than the list of quickest times

export function createStats(g) {
  const { $, audio, pose, clock, dayKey, calm, tap, buzz, people, cards } = g, S = () => g.state;
  let guest = null, lines = [], said = 0; // guest: another player's answer from the server, or null for your own page
  const count = o => Object.values(o).filter(Boolean).length;

  /** Your own numbers. With an account, the server's count of first solves; without one, the treats kept on this device. */
  function own() {
    const s = S(), A = s.acct, on = people.on(), kept = [3, 2, 1].map(k => Object.values(s.stars).filter(v => v === k).length), sent = [A.how.perfect, A.how.one, A.how.more], how = on && sent.some(Boolean) ? sent : kept, all = how.reduce((a, b) => a + b);
    return { name: on ? s.me.name : '', how, some: on && s.lvl > all, // levels played offline, or before the account, may not be counted
       naps: s.naps, rank: on && A.points && s.me.name ? A.rank : 0, points: A.points, streak: longest(Object.keys(s.daily)), rush: s.rush.best, cards: cards.count(), on, levels: s.lvl, quilts: s.endless.won };
  }
  const theirs = j => ({ name: j.name, how: [j.how?.perfect || 0, j.how?.one || 0, j.how?.more || 0], naps: j.naps || 0, rank: j.rank || 0, points: j.points || 0, streak: j.streak || 0, rush: j.rush || 0, cards: new Set([...Object.keys(j.own || {}), ...Object.keys(j.shiny || {})]).size, on: true });
  function quickest() {
    const F = {}, add = (n, ms) => { if (n >= 5 && n <= 11 && Number.isFinite(ms) && ms > 0) F[n] = Math.min(ms, F[n] ?? 1e12); }; for (const n in S().fast) add(+n, S().fast[n]); [...SIZES].forEach((n, i) => add(+n, S().best[i])); return Object.entries(F);
  }
  function remarks(p, quick) {
    const [a, b, c] = p.how, all = a + b + c, times = n => n === 1 ? 'once' : `${num(n)} times`; if (guest) return [`${p.name} has found me ${times(p.naps)}.`, a ? `${num(a)} ${a === 1 ? 'level' : 'levels'} without any help. Not bad at all.` : 'We’re still getting to know each other.'];
    return [!all ? 'We haven’t played yet. I’ll go and hide.' : a / all >= .9 && a > 9 ? 'You hardly ever need help. I should hide better.' : a / all >= .6 ? `You found me without help ${times(a)}. I’m impressed.` : 'You’re getting warmer. I’ll be napping right here.',
      p.naps ? `${num(p.naps)} ${p.naps === 1 ? 'nap' : 'naps'}, all interrupted by you.` : '', quick.length ? `Your quickest find took ${clock(Math.min(...quick.map(q => q[1])))}. I had barely closed my eyes.` : '',
      p.rush ? `${p.rush} ${p.rush === 1 ? 'quilt' : 'quilts'} in one Rush. I need a lie-down.` : 'You haven’t tried Rush yet. I’ll run if you will.', p.streak > 2 ? `${p.streak} days in a row at best. I set my clock by you.` : ''].filter(Boolean);
  }

  function draw() {
    const p = guest ? theirs(guest) : own(), [a, b, c] = p.how, all = a + b + c, q = all ? a / all : 0, t = titleOf(a), up = nextTitle(a), quick = guest ? [] : quickest();
    $('statsH').textContent = guest ? 'How they’re doing' : 'How you’re doing'; $('statsMe').hidden = !!guest || !people.api || people.young(); $('statsMe').textContent = p.on ? 'Account' : 'Sign up'; $('stWho').textContent = p.name; $('stWho').hidden = !p.name;
    people.pal(guest?.name || ''); $('stHero').style.setProperty('--f', t.f); $('stTitle').textContent = t.name; pose($('stPep'), t.pose); lines = remarks(p, quick); said = 0; $('stSays').textContent = lines[0];
    $('stPawT').textContent = all ? `${num(a)} of ${num(all)} ${p.some ? 'counted ' : ''}${all === 1 ? 'level' : 'levels'} solved with no slips, hints or finds` : 'Solve a level with no slips, hints or finds and the paw starts to fill.';
    const pc = Math.floor(q * 100); $('stPct').textContent = pc + '%'; $('stPaw').setAttribute('aria-label', `${pc}% perfect`); $('stFill').style.transform = `translateY(${184 * (1 - q)}px)`;
    $('stHow').innerHTML = [[a, 3, 'perfect'], [b, 2, 'one slip or hint'], [c, 1, 'more help']].map(([n, k, w]) => `<li><b>${num(n)}</b>${[0, 1, 2].map(i => `<i class="treat${i < k ? '' : ' no'}"></i>`).join('')}<span>${w}</span></li>`).join('');
    $('stNext').hidden = !!guest; $('stNext').textContent = up ? `${up.at - a} more perfect ${up.at - a === 1 ? 'solve' : 'solves'} and Pepper makes you ${up === TITLES.at(-1) ? '' : 'a '}${up.name}.` : 'That’s the top title. Pepper is saving you the warm spot.';
    const N = [[8, num(p.naps), p.naps === 1 ? 'nap found' : 'naps found', '#7fcbed', 'hi'], p.on ? [4, p.rank ? '#' + num(p.rank) : '–', 'place', '#f9d44c'] : [4, num(p.levels), 'levels done', '#f9d44c'], p.on ? [4, num(p.points), 'points', '#bfda4b'] : [4, num(p.quilts), 'endless quilts', '#bfda4b'], [4, num(p.streak), 'best day streak', '#f57c6e'], [4, num(p.rush), 'best Rush', '#7ed6a5']];
    $('stQuilt').innerHTML = N.map(([w, n, s, f, h]) => `<div class="${h || ''}" style="--w:${w};--f:${f}"><b>${n}</b>${s}</div>`).join('') + `<button style="--w:12;--f:#f7aecb"><b>${p.cards} of 32</b><u>${guest ? 'See their Pepper cards' : 'See my Pepper cards'}</u></button>`;
    $('stQuilt').lastChild.onclick = () => { audio.play('button'); if (guest) cards.visit(guest); else cards.open(); };
    $('stAbout').hidden = !guest || guest.name === S().me.name; $('stDays').hidden = !!guest; $('stFast').hidden = !!guest || !quick.length; if (guest) return; days();
    $('stSizes').innerHTML = quick.map(([n, ms], i) => `<li style="--n:${n};--f:${COLORS[i]}"><i></i><b>${clock(ms)}</b>${n} by ${n}</li>`).join('');
  }

  /* ---------- the last two weeks of dailies: a bar for each day, and a tap reads it out ---------- */
  function days() {
    const today = Date.parse(dayKey()), D = S().daily, list = Array.from({ length: 14 }, (_, i) => { const k = new Date(today - (13 - i) * 864e5).toISOString().slice(0, 10), d = D[k]; return { d: d && Number.isFinite(d.ms) ? d : null, at: new Date(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) }; });
    const got = list.filter(x => x.d).map(x => x.d.ms), top = Math.max(...got, 1), tell = i => { const { d, at } = list[i]; [...$('stBars').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('stPick').textContent = `${at}: ${d ? `${clock(d.ms)}, ${d.stars > 2 ? 'Perfect Paws' : 'with a slip or help'}` : 'no nap found'}`; };
    $('stDaysT').textContent = got.length ? `${got.length} of the last 14 days. Best ${clock(Math.min(...got))}${got.length > 1 ? `, on average ${clock(got.reduce((a, b) => a + b) / got.length)}` : ''}.` : 'None in the last 14 days. There’s a new one every day.';
    $('stBars').innerHTML = list.map(({ d, at }) => `<button class="${d ? d.stars > 2 ? 'p' : '' : 'no'}" aria-label="${at}">${d?.stars > 2 ? `<svg viewBox="0 0 200 184" aria-hidden="true">${PADS}</svg>` : ''}<i style="--h:${d ? Math.max(3, d.ms / top * 82) : 0}%"></i></button>`).join('');
    [...$('stBars').children].forEach((b, i) => { b.onclick = () => { audio.play('tap'); tell(i); }; }); $('stFrom').textContent = list[0].at; $('stTo').textContent = list[13].at; tell(Math.max(0, list.findLastIndex(x => x.d)) || 13);
  }

  $('stPads').innerHTML = PADS;
  $('stCat').onclick = () => { said = (said + 1) % lines.length; $('stSays').textContent = lines[said]; audio.play('tap', { step: said * 2 }); buzz(10); if (!calm.matches) $('stCat').animate([{ transform: 'none' }, { transform: 'scale(1.05,.93)' }, { transform: 'translateY(-7%) scale(.97,1.05)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); };
  const top = () => { $('statsIn').parentNode.scrollTop = 0; };
  function open() { guest = null; g.quit(); g.show('stats'); draw(); top(); people.refresh().then(() => { if (g.screen === 'stats' && !guest) draw(); }); }
  function visit(j) { guest = j; g.show('stats'); draw(); top(); }
  tap('stAbout', () => people.about(guest.name)); tap('statsMe', () => people.open()); $('dMe').addEventListener('close', () => { if (g.screen === 'stats' && !guest) draw(); });
  return { open, visit, back: () => { g.show('stats'); draw(); }, get guest() { return !!guest; }, get name() { return guest?.name || ''; } };
}
