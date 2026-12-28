// More, Settings, the levels, the daily calendar, endless boards, the picture album, privacy and hidden players.
import { E } from './engine.js';
import { people } from './account.js';
import { audio } from './audio.js';
import { native } from './native.js';
import { center } from './center.js';
import { LOOKS } from './sight.js';
import { naps, pet } from './home.js';
import { setNight } from './night.js';
import * as install from './install.js';
import * as ui from './ui.js';
const { $, VIEW, INK, go, home, sheet, closeSheet, row, each, some, seven, pep, cat, topper, toast, feel, esc, headOf } = ui;

const num = n => n.toLocaleString('en-US'), clock = ms => { const s = Math.floor(ms / 1000); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
const top = (word, art, ink) => `<div class="acchead" style="--c:${INK(ink)}"><span class="fit"><span>${word}</span></span>${art}</div>`;
const line = (k, t, note = '', small = '') => `<button class="line two2" data-k="${k}"><span>${t}${small ? `<small>${small}</small>` : ''}</span>${note ? `<small>${note}</small>` : ''}</button>`;
const flip = (k, t, on, small = '') => `<button class="line two2" role="switch" aria-checked="${!!on}" data-k="${k}"><span>${t}${small ? `<small>${small}</small>` : ''}</span><span class="sw"></span></button>`;
const board = f => ui.need('play').then(m => m && f(m)); // the pause sheet's board styles and rules live with the board
const join = () => ui.need('signin').then(m => m?.join(() => home(), () => home()));

/* ---------- More ---------- */
export function menu() {
  const on = people.on(), to = id => () => { closeSheet(); go(id); };
  sheet(`<div class="menu">${row('levels', 'Levels', `${num(E.S.lvl)} solved`) + row('month', 'Daily calendar', E.streak() ? `${some(E.streak(), 'day')} in a row` : 'Every nap so far') + row('endless', 'Endless', 'Any size you like') + row('who', 'You', 'Your page') + row('pictures', 'Pictures', `${E.PICS.filter(p => E.S.lvl >= p[0]).length} of ${E.PICS.length}`) + (on ? row('account', 'Account', esc(people.me().name)) : people.api && !people.young() ? row('join', 'Sign up', 'or log in') : '') + (install.way() ? row('put', 'Home screen', 'Keep Pepper there') : '') + row('settings', 'Settings') + row('pet', 'Pet Pepper')}</div>${row('close', 'Close', '', 'go')}`,
    { levels: to('levels'), month: to('month'), endless: to('endless'), pictures: to('pictures'), settings: to('settings'), account: to('account'), who: to('who'), join: () => { closeSheet(); join(); }, put: install.open, pet: () => { closeSheet(); home(0); pet.pat(); }, close: closeSheet });
}

/* ---------- Settings ---------- */
const NAPS = [[9, '9 am'], [13, '1 pm'], [19, '7 pm']], remind = () => native.remind(E.S.set.nap ? E.S.set.napAt : null, !!E.S.daily[E.dayKey()]);
/** After any switch: saved, heard and seen at once. */
export function apply(k) { audio.setSound(E.S.set.sound); audio.setMusic(E.S.set.music); if (k === 'large') { ui.text(); ui.refit(); ui.roomy(ui.cur); } if (k === 'calm') ui.calmer(); if (k) E.emit('set', k); }
const SWITCH = [['large', 'Bigger text', 'Your phone’s own text size counts too'], ['calm', 'Less motion', 'Pepper and the screens hold still'], ['sound', 'Sounds'], ['music', 'Music'], ['buzz', 'Vibration', native.app ? '' : 'On phones that support it'], ['clock', 'Show the timer'], ['only', 'Only the Pepper button places her', 'A double tap or a hold never guesses']];
/** What is crossed off by itself when she is found. */
const AROUND = [['', 'Nothing'], ['near', 'Around her'], ['fill', 'All']], ABOUT = { '': 'You cross off every square yourself.', near: 'When you find Pepper, the squares touching her are crossed off.', fill: 'When you find Pepper, her row, column and patch are crossed off, too. Easier.' }, around = () => E.S.set.fill ? 'fill' : E.S.set.near ? 'near' : '';
const legal = (path, t) => !document.querySelector('meta[name="pd-pages"]') ? '' : `<a class="line" href="${path}" target="_blank" rel="noopener"><span>${t}</span></a>`;
VIEW.settings = (back = () => home()) => {
  const set = E.S.set, style = () => LOOKS.find(l => l[0] === set.look)?.[1] || LOOKS[0][1], on = people.on(), hid = people.hiddenNames().length;
  return { ink: 'paper', title: 'Settings', note: 'Free to play. No ads.', back,
    body: `<div class="list plain">${top('My way', pep(), 'leaf')}<div class="line two2"><span id="nightT">Night mode</span></div><div class="seg" role="radiogroup" aria-labelledby="nightT">${[['off', 'Off'], ['on', 'On'], ['phone', matchMedia('(pointer:coarse)').matches ? 'Like my phone' : 'Like my computer']].map(([v, t]) => `<button role="radio" data-night="${v}" aria-checked="${set.night === v}">${t}</button>`).join('')}</div>${line('style', 'Board style', style())}${SWITCH.map(([k, t, d]) => flip(k, t, set[k], d)).join('')}
      <div class="line two2"><span id="aroundT">Cross off for me<small data-about role="status">${ABOUT[around()]}</small></span></div><div class="seg" role="radiogroup" aria-labelledby="aroundT">${AROUND.map(([v, t]) => `<button role="radio" data-around="${v}" aria-checked="${around() === v}">${t}</button>`).join('')}</div>
      ${native.app ? flip('nap', 'Daily nap reminder', set.nap, 'Once a day, unless you’ve found her already') + `<div class="seg" data-at role="radiogroup" aria-label="When to remind you" ${set.nap ? '' : 'hidden'}>${NAPS.map(([v, t]) => `<button role="radio" data-v="${v}" aria-checked="${set.napAt === v}">${t}</button>`).join('')}</div>` : ''}
      ${line('how', 'How to play')}${native.app ? line('center', center.live ? 'Open Game Center' : 'Sign in to Game Center') : ''}${line('news', 'What’s new')}
      ${on ? line('account', 'Account', esc(people.me().name)) : people.api && !people.young() ? line('join', 'Sign up or log in') : ''}${hid ? line('hidden', 'Hidden players', num(hid)) : ''}${people.api && !people.young() ? line('trouble', 'Something’s wrong?', '', 'Tell the people who make this') : ''}${line('privacy', 'Privacy')}${people.api ? legal('/support', 'Help and questions') : ''}
      ${on ? '' : line('erase', 'Erase my progress')}<p class="fine">PepperDoku ${E.VERSION}</p></div>`,
    wire: s => {
      const at = s.querySelector('[data-at]'), DO = {
        style: () => board(m => { const done = () => { closeSheet(); if (s.isConnected && ui.cur === s) s.querySelector('[data-k=style]').lastElementChild.textContent = style(); }; m.styles(done); }), how: () => board(m => m.how(closeSheet)), news: () => go('news'), account: () => go('account'), join, hidden: () => go('hidden'), privacy: () => go('privacy'), trouble, erase,
        center: async b => { const { live, text } = await center.open(); b.firstElementChild.textContent = live ? 'Open Game Center' : 'Sign in to Game Center'; if (text) toast(text, 5000); },
        nap: async b => { // iOS asks for permission the first time it is switched on, and never before
          const want = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', want); const yes = want && await native.mayRemind(); if (b.getAttribute('aria-checked') !== String(want)) return; // switched back while iOS was asking
          set.nap = yes; E.saveNow(); b.setAttribute('aria-checked', yes); at.hidden = !yes; remind(); if (want && !yes) toast('Notifications are off for PepperDoku. You can allow them in your iPhone’s Settings.', 5000);
        },
      };
      each(s, '[data-k]', b => { const k = b.dataset.k; feel('selection', 1); if (DO[k]) return DO[k](b); set[k] = !set[k]; if (k === 'music') set.offered = true; b.setAttribute('aria-checked', set[k]); E.save(); apply(k); });
      each(s, '[data-night]', b => { set.night = b.dataset.night; E.save(); feel('selection', 1); s.querySelectorAll('[data-night]').forEach(e => e.setAttribute('aria-checked', e === b)); setNight(set.night); });
      each(s, '[data-around]', b => { const v = b.dataset.around; set.near = v !== ''; set.fill = v === 'fill'; set.picked = true; E.save(); people.changed(); feel('selection', 1); s.querySelectorAll('[data-around]').forEach(e => e.setAttribute('aria-checked', e === b)); s.querySelector('[data-about]').textContent = ABOUT[v]; });
      each(s, '[data-v]', b => { set.napAt = +b.dataset.v; E.save(); feel('selection', 1); s.querySelectorAll('[data-v]').forEach(e => e.setAttribute('aria-checked', e === b)); remind(); });
      s.querySelectorAll('a.line').forEach(outside);
    } };
};
/** What is wrong, picked from a list. Only somebody with an account, who is 13 or older, can add words of their own. */
const WRONG = [['load', 'Something doesn’t load'], ['board', 'The board acts up'], ['cards', 'Cards or treats are missing'], ['sign', 'I can’t sign in'], ['look', 'It looks wrong'], ['other', 'Something else']];
function trouble() {
  const send = (what, text = '') => async b => { if (b.disabled) return; b.disabled = true; try { await people.trouble(what, text); closeSheet(); toast('Thank you. Somebody will look at it.', 4000); } catch (e) { b.disabled = false; toast(people.why(e), 4000); } };
  const say = (what, t) => { const p = sheet(`<h2 class="ask2">${t}</h2><form class="tell" novalidate><textarea maxlength="400" rows="4" aria-label="What happened? You can leave this empty" placeholder="What happened? You can leave this empty."></textarea></form><p>Please leave out names and addresses. We also get your version, screen size and browser.</p>${row('n', 'Never mind')}${row('y', 'Send', '', 'go')}`, { n: closeSheet, y: b => send(what, p.querySelector('textarea').value)(b) }); };
  sheet(`<h2 class="ask2">What’s wrong?</h2>${people.on() ? '' : '<p>We also get your version, screen size and browser.</p>'}${WRONG.map(([k, t]) => row(k, t)).join('')}${row('n', 'Never mind', '', 'go')}`, { n: closeSheet, ...Object.fromEntries(WRONG.map(([k, t]) => [k, people.on() ? () => say(k, t) : send(k)])) });
}
const outside = a => { a.onclick = e => { feel('light', 1); if (native.app) { e.preventDefault(); native.visit(a.getAttribute('href')); } }; };
const erase = () => sheet(`<h2 class="ask2">Erase everything?</h2><p>Your levels, streak, cards and outfits on this device go for good. Nobody can bring them back, not even Pepper.</p>${row('y', 'Erase it all', '', 'sure')}${row('n', 'Keep it', '', 'go')}`, { y: () => { closeSheet(); E.erase(); home(0); toast('All fresh. Level 1 is waiting.'); }, n: closeSheet });

VIEW.privacy = (back = () => go('settings')) => ({ ink: 'leaf', cls: 'sign', title: 'Privacy', note: 'The short version.', back,
  body: `<div class="list plain">${top('I can keep a secret', cat('shy', 84, -30), 'leaf')}${[['Your email', 'Only for signing in. Never shown, never sold.'], ['Your nickname', 'Other players see it, with your scores, what I wear and three cards. Friends see more.'], ['Your birthday', 'Never kept. Only whether you’re old enough.'], ['Ads and tracking', 'None.'], ['Changed your mind?', people.on() ? 'Delete everything any time under Account.' : 'Without an account, your saved game stays on this device.']].map(([a, b]) => `<div class="line two2"><span>${a}<small>${b}</small></span></div>`).join('')}${people.api ? legal('/privacy', 'The full policy') : ''}</div>`,
  wire: s => s.querySelectorAll('a.line').forEach(outside) });

VIEW.hidden = () => { const names = people.hiddenNames(); return { ink: 'paper', title: names.length ? some(names.length, 'hidden player') : 'Nobody', note: names.length ? 'You don’t see them. They aren’t told.' : 'You see every player.', back: () => go('settings'),
  body: `<div class="list plain">${top('Out of sight', cat('box', 84, -8), 'cobalt')}${names.map((n, i) => `<button class="line" data-i="${i}" aria-label="Show ${esc(n)} again"><span>${esc(n)}</span><small>Show again</small></button>`).join('')}</div>`,
  wire: s => each(s, '[data-i]', (e, i) => { feel('light', 1); people.show(names[i]); go('hidden'); toast(`${names[i]} is back.`); }) }; };

/* ---------- Levels: a hundred at a time, more than 15,000 of them ---------- */
const PAGE = 100, SHEET = ['leaf', 'cobalt', 'pink', 'tomato', 'marigold'], all = () => Math.max(E.total() || 200, E.S.lvl + 1);
let page = -1; const tick = () => new Promise(requestAnimationFrame);
/** p: which hundred. at: a level to stand on instead of the next one. */
VIEW.levels = (p, at) => {
  const now = Math.floor(E.S.lvl / PAGE), last = Math.ceil(all() / PAGE) - 1; page = Math.max(0, Math.min(last, p ?? now)); const a = page * PAGE, b = Math.min(all(), a + PAGE), ink = SHEET[page % 5];
  const perfect = Object.values(E.S.stars).filter(v => v > 2).length, sizes = [a, b - 1].map(i => E.levelInfo(i).n).filter(Boolean), of = Math.min(b, E.S.lvl) - a;
  const tag = i => E.isHard(i) ? '<em aria-hidden="true">Hard</em>' : E.isBig(i) ? '<em aria-hidden="true">Big</em>' : '';
  const cell = i => { const { open, stars } = E.levelInfo(i), n = i + 1, c = n > 9999 ? 'xl' : n > 999 ? 'l' : ''; return i === E.S.lvl ? `<button class="cur ${c}" data-n="${i}" aria-label="Level ${n}, the next one${E.isHard(i) ? ', hard' : E.isBig(i) ? ', a Big quilt' : ''}"><span>${num(n)}</span>${tag(i)}<img src="${headOf()}" alt=""></button>` : open ? `<button class="done ${c}" data-n="${i}" aria-label="Level ${n}, ${stars ? `${stars} of 3 hearts` : 'solved'}"><span>${n}</span>${stars ? `<i class="h${stars}" aria-hidden="true"></i>` : ''}</button>` : `<button class="far ${c}" aria-disabled="true" data-n="${i}" aria-label="Level ${n}, not open yet${E.isHard(i) ? ', hard' : ''}"><span>${n}</span>${tag(i)}</button>`; };
  return { ink: 'k', title: 'Levels', note: `${num(E.S.lvl)} solved${perfect ? `, ${num(perfect)} with every heart` : ''}. ${num(all())} in all.`, back: () => home(0),
    body: `<div class="list"><div class="set" style="--c:${INK(ink)}"><span class="fit"><span>${num(a + 1)} to ${num(b)}</span></span><small>${of >= b - a ? 'All solved' : of > 0 ? `${of} solved` : 'Not open yet'}${sizes.length === 2 ? `, ${sizes[0] === sizes[1] ? `${sizes[0]} by ${sizes[0]}` : `${sizes[0]} by ${sizes[0]} to ${sizes[1]} by ${sizes[1]}`}` : ''}</small></div><div class="nums" style="--c:${INK(ink)}"></div></div>`,
    acts: [['Earlier', () => page && go('levels', page - 1), page ? '' : 'off'], [page === now ? 'Find a level' : 'My level', () => page === now ? find() : go('levels'), 'go'], ['Later', () => page < last && go('levels', page + 1), page < last ? '' : 'off']],
    wire: s => {
      const g = s.querySelector('.nums'), l = s.querySelector('.list'), html = (i, j) => { let h = ''; for (i = Math.max(a, i), j = Math.min(b, j); i < j; i++) h += cell(i); return h; };
      g.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; const i = +b.dataset.n; if (i > E.S.lvl) { feel('error'); return toast(`Solve level ${num(E.S.lvl + 1)} first, then they open one by one.`); } feel('light', 1); E.play(i); };
      // A hundred squares at once are too much for one frame. What is in sight is there in the first one, and then the page has nothing to do while the screen slides in; the rest comes row by row when nothing moves any more, or at once when somebody touches it.
      const W = l.clientWidth, H = l.clientHeight, cols = W < 580 ? 5 : 8, R = Math.max(56, Math.min(W * .19, 84)) + 4, mine = E.S.lvl >= a && E.S.lvl < b, on = at ?? (mine ? E.S.lvl : -1), half = Math.ceil(H / R / 2) + 1, row = i => Math.floor((i - a) / cols), add = (i, j) => g.insertAdjacentHTML('beforeend', html(i, j));
      const i0 = on < 0 ? a : a + Math.max(0, Math.min(row(on), mine ? row(E.S.lvl) : 99) - half) * cols, end = a + ((on < 0 ? half : row(on) + 2) + half) * cols, stand = y => { l.scrollTop = y - H / 2 + (at == null ? 60 : 40); };
      g.style.minHeight = `${Math.max(Math.ceil((b - a + (mine ? 3 : 0)) / cols), mine ? row(E.S.lvl) + 2 : 0) * R}px`; if (i0 > a) g.innerHTML = `<i class="gap" style="height:${row(i0) * R - 4}px"></i>`; if (on >= 0) stand(g.offsetTop + (row(on) + ((on - a) % cols > cols - 2)) * R); /* two wide: in the last column it goes one row down */ add(i0, end);
      if (at != null) stand(g.querySelector(`[data-n="${on}"]`).offsetTop);
      (async () => {
        let i, fast = false; const rest = () => fast ? tick() : new Promise(r => setTimeout(r, 100)); await new Promise(r => { setTimeout(r, 700); for (const k of ['pointerdown', 'wheel', 'keydown']) l.addEventListener(k, () => { fast = true; r(); }, { once: true, passive: true }); }); if (!g.isConnected) return;
        const more = cols; for (i = end; i < b; i += more) { add(i, i + more); await rest(); if (!g.isConnected) return; }
        const gap = g.querySelector('.gap'); for (i = a; i < i0; i += more) { gap.insertAdjacentHTML('beforebegin', html(i, Math.min(i0, i + more))); if (i + more < i0) gap.style.height = `${row(i0 - i - more + a) * R - 4}px`; else gap.remove(); await rest(); if (!g.isConnected) return; } g.style.minHeight = '';
      })();
      if (!E.total()) E.ready().then(ok => { if (ok && ui.cur === s && page === (p ?? now)) go('levels', p); });
    } };
};
const find = () => { const p = sheet(`<h2>Which level?</h2><form class="ask1"><label><span class="vh">Level number</span><input inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" enterkeyhint="go" placeholder="${E.S.lvl + 1}"></label></form>${row('n', 'Never mind')}${row('y', 'Show me', '', 'go')}`, { n: closeSheet, y: () => show() });
  const show = () => { const n = parseInt(p.querySelector('input').value.replace(/\D/g, ''), 10) || E.S.lvl + 1, i = Math.max(0, Math.min(all(), n) - 1); closeSheet(); const s = go('levels', Math.floor(i / PAGE), i), e = s.querySelector(`[data-n="${i}"]`); if (e) { e.classList.add('here'); e.focus({ preventScroll: true }); } };
  p.querySelector('form').onsubmit = e => { e.preventDefault(); show(); }; p.querySelector('input').focus({ preventScroll: true }); };

/* ---------- the daily calendar: every nap so far, also the ones that were missed ---------- */
/** Another month on the same screen: only the days and the title are new, so half as much is made as by go(). */
function turn(m) {
  const s = $('#month'), v = VIEW.month(m), b = s.querySelector('.slab b'), w = ui.heads(b, [v.title])[0], t = document.createElement('div'); t.innerHTML = v.body;
  s.className = s.className.replace(/ month w\d/, ` ${v.cls}`); s.querySelector('.cal').replaceChildren(...t.querySelector('.cal').childNodes); b.textContent = v.title; if (w) b.style.fontStretch = w; v.wire(s); ui.after(() => { if (ui.cur === s && !s.contains(document.activeElement)) b.focus({ preventScroll: true }); });
}
const FIRST = '2026-01-05', key = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, said = {}, words = (k, o) => (said[o.month + o.day] ??= new Intl.DateTimeFormat('en-US', o)).format(new Date(k + 'T12:00')); // made once: thirty new ones take a slow phone 15 ms
VIEW.month = m => {
  const today = E.dayKey(), M = m || today.slice(0, 7), [y, mo] = M.split('-').map(Number), len = new Date(y, mo, 0).getDate(), lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7, k = E.streak(), mend = E.mend(), done = E.S.daily[today], h = headOf(), n = naps();
  const move = d => { const t = new Date(y, mo - 1 + d, 1); turn(key(t.getFullYear(), t.getMonth() + 1, 1).slice(0, 7)); }, first = M <= FIRST.slice(0, 7), last = M >= today.slice(0, 7), tail = (7 - (lead + len) % 7) % 7;
  const day = d => { const q = key(y, mo, d), on = E.S.daily[q], late = E.S.late[q], shut = q > today || q < FIRST, name = words(q, { month: 'long', day: 'numeric' }), img = `<img src="${h}" alt="">`;
    return shut ? `<span class="f">${d}</span>` : `<button data-day="${q}" class="${on ? 'y' : late ? 'l' : ''} ${q === today ? 't' : ''} ${q === mend?.day ? 'm' : ''}" aria-label="${name}${q === today ? ', today' : ''}${on ? `, found in ${clock(on.ms)}` : late ? ', found later' : q === mend?.day ? ', missed. Find her to mend your streak' : ', not played'}"><span>${on || late ? img : ''}<b>${d}</b></span></button>`; };
  return { ink: 'cobalt', title: `${words(M + '-01', { month: 'long' })}${y === +today.slice(0, 4) ? '' : ` ${y}`}`, cls: `month w${(lead + len + tail) / 7}`, back: () => home(1), note: `${seven(n)}<span>${n === 7 ? 'All seven. 60 treats on top.' : `${7 - n} more for 60 treats`}</span>`,
    body: `<span class="fit"><span>${k ? some(k, 'day') : 'Hello'}</span></span><div class="cal"><div class="turn"><button data-go="-1" ${first ? 'aria-disabled="true"' : ''} aria-label="The month before"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M21 4L9 16l12 12" fill="none" stroke="currentColor" stroke-width="7"/></svg></button><p>${mend ? `Find ${words(mend.day, { month: 'short', day: 'numeric' })}: ${mend.days} in a row` : 'Tap any day to play it'}</p><button data-go="1" ${last ? 'aria-disabled="true"' : ''} aria-label="The next month"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 4l12 12-12 12" fill="none" stroke="currentColor" stroke-width="7"/></svg></button></div>${[...'MTWTFSS'].map(d => `<i aria-hidden="true">${d}</i>`).join('')}${'<span class="f"></span>'.repeat(lead)}${Array.from({ length: len }, (_, i) => day(i + 1)).join('')}${'<span class="f"></span>'.repeat(tail)}</div>`,
    acts: [[done ? 'Play it again' : E.S.cur.d?.id === today ? 'Keep playing' : 'Play today’s', () => E.playDaily(), 'go'], ...(people.api ? [['Ranking', () => go('table', 'day')]] : [])],
    wire: s => { const c = s.querySelector('.cal'), t = s.querySelector('.cal .t'); if (t) c.scrollTop = t.offsetTop + t.offsetHeight - c.clientHeight; /* on a small screen the month scrolls */ each(s, '[data-day]', b => { feel('light', 1); b.dataset.day === today ? E.playDaily() : E.playLate(b.dataset.day); }); each(s, '[data-go]', b => { if (b.getAttribute('aria-disabled')) return; feel('selection', 1); move(+b.dataset.go); }); } };
};

/* ---------- endless: a new board of the size and kind you like ---------- */
const TIERS = [[2, 'Gentle'], [3, 'Tricky'], [4, 'Fiendish']];
VIEW.endless = () => {
  const e = E.S.endless, c = E.S.cur.e?.lv, seg = (k, list, name) => `<div class="seg" role="radiogroup" aria-label="${name}">${list.map(([v, t, l]) => `<button role="radio" data-e="${k}" data-v="${v}" aria-checked="${e[k] === v}" ${l ? `aria-label="${l}"` : ''}>${t}</button>`).join('')}</div>`, best = () => E.S.fast[e.n] ? `Your quickest ${e.n} by ${e.n} took ${clock(E.S.fast[e.n])}.` : `A new ${e.n} by ${e.n}, just for you.`;
  return { ink: 'pink', title: 'Endless', note: best(), back: () => home(),
    body: `<div class="list plain">${top('No end in sight', topper('yarn', 88, -18), 'pink')}<h3 class="cap">How big</h3>${seg('n', E.SIZES.map(n => [n, `${n}<small>by ${n}</small>`, `${n} by ${n}`]), 'How big')}<h3 class="cap">How hard</h3>${seg('tier', TIERS, 'How hard')}<div class="line"><span>Boards done</span><b>${num(e.won)}</b></div></div>`,
    acts: c ? [[`Carry on, ${c.n} by ${c.n}`, () => E.playEndless(), 'go'], ['New board', () => E.playEndless(true)]] : [['Make a board', () => E.playEndless(true), 'go']],
    wire: s => { let t = setTimeout(E.bakeEndless, 400); const soon = () => { clearTimeout(t); t = setTimeout(() => ui.cur === s && E.bakeEndless(), 400); }; each(s, '[data-e]', b => { e[b.dataset.e] = +b.dataset.v; E.save(); feel('selection', 1); s.querySelectorAll(`[data-e=${b.dataset.e}]`).forEach(q => q.setAttribute('aria-checked', q === b)); s.querySelector('.slab i').textContent = best(); soon(); }); } };
};

/* ---------- the picture album: one for every milestone ---------- */
VIEW.pictures = open => {
  const P = E.PICS, have = P.filter(p => E.S.lvl >= p[0]).length, nx = P.find(p => E.S.lvl < p[0]);
  return { ink: 'k', title: `${have} of ${P.length}`, note: nx ? `The next picture is at level ${num(nx[0])}.` : 'You have every picture there is.', back: () => home(),
    body: `<div class="list"><div class="set" style="--c:${INK('marigold')}"><span class="fit"><span>Pictures</span></span></div><div class="pics">${P.map(([at, name], i) => E.S.lvl >= at ? `<button data-p="${i}" aria-label="${name}"><img loading="lazy" decoding="async" src="photos/${i + 1}.jpg" alt=""><span>${name}</span></button>` : `<div><b>${num(at)}</b><span>Level ${num(at)}</span></div>`).join('')}</div></div>`,
    wire: s => { const big = i => { sheet(`<div class="pic1"><img src="photos/${i + 1}.jpg" alt="Pepper: ${P[i][1]}"></div><h2>${P[i][1]}</h2>${row('ok', 'Lovely', '', 'go')}`, { ok: closeSheet }, { ink: 'k' }); }; each(s, '[data-p]', b => { feel('light', 1); big(+b.dataset.p); }); if (open != null && P[open] && E.S.lvl >= P[open][0]) { const b = s.querySelector(`[data-p="${open}"]`); s.querySelector('.list').scrollTop = b.offsetTop - 80; big(+open); } } };
};
