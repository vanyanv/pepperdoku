// Letters from Pepper: after an update, returning players get the news once.
// She pops up on the home screen with a letter in her mouth. Tap it, and it opens into a real one.
const $ = id => document.getElementById(id);

/* What each version brought, newest first. For a new version, add an entry on top: the button is what "try it" presses on the
   home screen, and pic is a name from PICS below or a file in art/. She says it herself, so "me" is Pepper.
   Something that is still being made has `soon: true` and no button: its pic is a wide file in art/, and it can only be looked at.
   An offer that ends has `until`: it comes first, and its whole entry is gone from then on. `alone` is what she writes above a thing that is the only news. */
/** The end of January 1 in California: an account made before this gets 10 free packs when the new cards come out. */
export const GIFT_UNTIL = Date.UTC(2027, 0, 2, 8);
export const NEWS = [
  { v: '1.21.0', title: 'I tidy up now', items: [
    { name: 'Hide or report a name', text: 'Seen a nickname that hisses? Tap it on the leaderboard. You can hide it, or tell me and I’ll have it looked at.', go: 'See the leaderboard', button: 'bLead', color: '#f7b32f', pic: 'trophy.webp' }] },
  { v: '1.20.2', title: 'Ten packs, on me', until: GIFT_UNTIL, items: [
    { name: '10 free packs', alone: 'A thank-you for finding me so early.', text: 'Have an account by January 1, and 10 packs of my new cards are yours when they come out. Signed in already? Then you’re on my list.', go: 'My account', button: 'bMe', color: '#f7aecb', pic: 'cards' }] },
  { v: '1.20.1', title: 'Psst, a sneak peek', items: [
    { soon: true, name: 'I’m redecorating', text: 'A big new look, with me on every page. Your levels, cards and streak all come along.', color: '#f7b32f', pic: 'soon-look.webp' },
    { soon: true, name: 'Pick your own board', text: 'The new one is easier to see, also if you’re color-blind. Or choose another style you like better.', color: '#7ed6a5', pic: 'soon-boards.webp' },
    { soon: true, name: 'New cards and outfits', text: 'Packs to tear open, and I dress up now. If you’re very lucky, there’s an outfit inside.', color: '#9db6f7', pic: 'soon-cards.webp' }] },
  { v: '1.20.0', title: 'Bring your friends!', items: [
    { name: 'Friends', text: 'Send your link, or ask by nickname. Once you both say yes, you get a leaderboard of your own.', go: 'Find my friends', button: 'bLead', color: '#f7aecb', pic: 'party.webp' }] },
  { v: '1.16.0', title: 'No peeking!', items: [
    { name: 'A new race every week', text: 'Your best 40 levels and your dailies count, from Monday to Sunday. Bigger beds pay more. Hints and wrong guesses halve the points.', go: 'See the leaderboard', button: 'bLead', color: '#f7b32f', pic: 'trophy.webp' }] },
  { v: '1.15.0', title: 'Stay in touch, will you?', items: [
    { name: 'Points need a connection', text: 'From December 29, open a level online and it earns points. Offline I’m still there, just not counting.', go: 'Play a level', button: 'bPlay', color: '#7fcbed', pic: 'quilt' }] },
  { v: '1.13.0', title: 'I’ve been keeping score', items: [
    { name: 'How you’re doing', text: 'I have a title for you, and a paw that fills up when you find me without help.', go: 'See my page', button: 'bStats', color: '#ab9df0', pic: 'trophy.webp' }] },
  { v: '1.9.0', title: 'I found bigger beds', items: [
    { name: 'New levels 50 to 200', text: 'Small quilts, then big ones, up to 11 by 11 at level 200. Harder, too.', go: 'Play a level', button: 'bPlay', color: '#7fcbed', pic: 'quilt' }] },
  { v: '1.7.0', title: 'I’m on cards now', items: [
    { name: 'Pepper cards', text: `15 treats open a chest with 3 cards of me, some shiny.${Date.now() < new Date(2027, 0, 7) ? ' Christmas ones until January 6!' : ''}`, go: 'Open my cards', button: 'bCards', color: '#c9b3f0', pic: 'cards' }] },
  { v: '1.5.0', title: 'Pepper has been busy', items: [
    { name: 'Pepper Rush', text: 'Clear as many quilts as you can in 3 minutes. I’ll time you.', go: 'Play Rush', button: 'bRush', color: '#7ed6a5', pic: 'rush' },
    { name: 'Pet Pepper', text: 'Stroke me on the home screen. Careful with the belly.', go: 'Pet me', button: 'hero1', color: '#f7aecb', pic: 'pet' },
    { name: 'Perfect Paws', text: 'Find all of me with no misses and no help, and every paw lights up.', go: 'Play a level', button: 'bPlay', color: '#f7b32f', pic: 'paws' }] },
];
const MOST = 4; // more than this and the letter gets long
const newer = (a, b) => { const x = a.split('.'), y = b.split('.'); for (let i = 0; i < 3; i++) if (+x[i] !== +y[i]) return (+x[i] || 0) > (+y[i] || 0); return false; };
/** The news since `seen`, as one letter, or null. Somebody who has been away for several versions gets the newest things first. What is still coming never pushes out something they can use. */
export function since(seen, list = NEWS) { const l = list.filter(n => newer(n.v, seen || '0') && !(Date.now() >= n.until)), all = l.filter(n => !n.until).flatMap(n => n.items); return l.length ? { title: l[0].title, items: [...l.filter(n => n.until).flatMap(n => n.items), ...all.filter(i => i.soon), ...all.filter(i => !i.soon).slice(0, MOST)] } : null; }

const toes = '<ellipse cy="9" rx="14" ry="11"/><ellipse cx="-17" cy="-5" rx="5.5" ry="7.5" transform="rotate(-23 -17 -5)"/><ellipse cx="-6.500" cy="-15" rx="5.5" ry="8" transform="rotate(-6 -6.5 -15)"/><ellipse cx="6.5" cy="-15" rx="5.5" ry="8" transform="rotate(6 6.5 -15)"/><ellipse cx="17" cy="-5" rx="5.5" ry="7.5" transform="rotate(23 17 -5)"/>';
const paw = (x, y, k, fill = '#24121f', r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})" fill="${fill}">${toes}</g>`;
const svg = (box, inner, cls = '') => `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${inner}</svg>`;
const HEART = 'M0 13C-24-4-9-18 0-7 9-18 24-4 0 13z', cross = svg('0 0 24 24', '<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>');

// One small picture per kind of news. Anything unknown gets the letter's own heart.
const PICS = {
  rush: '<path d="M27 5h10v9H27zM48 13l6 6" fill="#24121f" stroke="#24121f" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="36" r="22" fill="#fff6e0" stroke="#24121f" stroke-width="5"/><path d="M32 36V20a16 16 0 0 1 13.900 24z" fill="#dc2f45"/><circle cx="32" cy="36" r="3.500" fill="#24121f"/>',
  pet: `<path d="M12 40c-5-9-1-14 4-10l6 6V15c0-6 8-6 8 0v13-17c0-6 8-6 8 0v17-14c0-6 8-6 8 0v16-9c0-5 7-5 7 0v16c0 12-7 21-19 21-10 0-16-6-22-18z" fill="#fff6e0" stroke="#24121f" stroke-width="4" stroke-linejoin="round"/><path d="${HEART}" transform="translate(36 42) scale(.72)" fill="#dc2f45"/>`,
  paws: paw(19, 43, .52, '#fff6e0', -14) + paw(44, 41, .52, '#fff6e0', 12) + paw(32, 18, .52, '#fff6e0'),
  quilt: `<g stroke="#24121f" stroke-width="4" stroke-linejoin="round"><rect x="8" y="8" width="48" height="48" rx="6" fill="#fff6e0"/><path d="M8 24h16v32H14q-6 0-6-6z" fill="#dc2f45"/><path d="M40 8h10q6 0 6 6v26H40z" fill="#f7b32f"/><path d="M24 8v48M40 8v48M8 24h48M8 40h48" fill="none"/></g>`,
  cards: `<g stroke="#24121f" stroke-width="4"><rect x="9" y="12" width="29" height="41" rx="5" transform="rotate(-12 23 32)" fill="#dc2f45"/><rect x="25" y="11" width="30" height="43" rx="5" transform="rotate(9 40 32)" fill="#fff6e0"/></g>${paw(40, 34, .5, '#24121f', 9)}`,
  '': `<path d="${HEART}" transform="translate(32 34) scale(1.700)" fill="#dc2f45" stroke="#fff6e0" stroke-width="2"/>`
};

let live = null; // only one letter at a time

// With `now`, the letter opens straight away, without her carrying it in first. `read` runs once the player has opened it: a letter only put away comes back next visit.
function deliver(ctx, { call, label, letter, now, read = () => { } }) {
  live?.();
  const { audio } = ctx, home = $('home'), pet = $('pet'), lean = $('lean1'), menu = $('menu'), still = ctx.calm || ctx.slow > 1;
  const play = (...a) => audio.play(...a), on = new AbortController(), listen = (t, e, f, o) => t.addEventListener(e, f, { signal: on.signal, ...o });
  let dlg = null, over = false, box = null;

  // She ducks behind the edge of the quilt, or comes back up from it. Her sleeping spot is only covered, never changed.
  const duck = up => {
    const box = pet.getBoundingClientRect(), edge = Math.max(0, box.bottom - menu.getBoundingClientRect().top);
    if (still) { pet.style.visibility = up ? '' : 'hidden'; return; }
    pet.style.visibility = ''; pet.style.clipPath = `inset(-20% -20% ${edge}px -20%)`;
    const a = lean.animate(up ? [{ transform: 'translateY(100%)' }, { transform: 'translateY(-4%) scale(.985,1.03)', offset: .65 }, { transform: 'none' }] : [{ transform: 'none' }, { transform: 'translateY(-3%)', offset: .25 }, { transform: 'translateY(100%)' }], { duration: up ? 300 : 170, easing: up ? 'ease-out' : 'ease-in' });
    a.onfinish = () => { if (pet.dataset.a !== id) return; pet.style.clipPath = ''; if (!up) pet.style.visibility = 'hidden'; else delete pet.dataset.a; };
  };
  const id = pet.dataset.a = String(Math.random());
  const place = () => {
    const shelf = menu.getBoundingClientRect().top, logo = $('logo').getBoundingClientRect().bottom, full = home.getBoundingClientRect();
    box.style.setProperty('--shelf', `${full.bottom - shelf - 9}px`); box.style.setProperty('--s', `${Math.max(120, Math.min(250, shelf - logo + 6))}px`);
  };
  // Put everything back. Safe to call twice.
  function stop(back) {
    if (over) return; over = true; live = null; on.abort(); box?.remove(); dlg?.close(); dlg?.remove();
    if (back === true && !still) duck(true); else { pet.style.clipPath = pet.style.visibility = ''; delete pet.dataset.a; }
  }
  live = stop;

  if (now) open(null, false); else (async () => {
    const load = n => { const i = new Image(); i.src = `art/${n}.webp`; return i.decode().then(() => true, () => false); };
    load('peek'); const ok = await Promise.race([load('mail'), new Promise(r => setTimeout(r, 4000, false))]);
    if (over) return; if (!home.classList.contains('on') || document.querySelector('dialog[open]')) return stop();
    box = document.createElement('div'); box.id = 'awcall'; box.className = ok ? '' : 'a-nocat';
    box.innerHTML = `<button class="a-open" aria-label="${label}"><span class="a-clip"><img alt="" draggable="false"></span><span class="a-say"><b>${call[0]}</b>${call[1]}</span></button>`;
    const say = box.querySelector('.a-say'), cat = box.querySelector('img'), x = document.createElement('button'); x.className = 'a-later'; x.setAttribute('aria-label', 'Not now'); x.innerHTML = cross;
    home.append(box); place(); $('say').textContent = `${call[0]} ${call[1].replace('<br>', ' ')}`;
    // The little close sits on the note's corner, but beside the big button rather than inside it.
    const pin = () => { place(); const b = box.getBoundingClientRect(), s = say.getBoundingClientRect(); x.style.left = `${s.right - b.left - 44}px`; x.style.top = `${s.top - b.top}px`; x.style.right = 'auto'; };
    x.style.pointerEvents = 'auto'; box.append(x); pin(); listen(window, 'resize', pin);
    if (ok) { ctx.pose(cat, 'mail'); duck(false); }
    if (!still) {
      if (ok) cat.animate([{ transform: 'translateY(102%)' }, { transform: 'translateY(-9%) scale(.95,1.07)', offset: .5, easing: 'ease-in' }, { transform: 'scale(1.06,.93)', offset: .74, easing: 'ease-out' }, { transform: 'none' }], { duration: 430, delay: 150, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.4,1)' });
      say.animate([{ transform: 'scale(0) rotate(-14deg)' }, { transform: 'none' }], { duration: 300, delay: 480, fill: 'backwards', easing: 'cubic-bezier(.2,1.7,.4,1)' });
      x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: 700, fill: 'backwards' });
    }
    box.querySelector('.a-open').onclick = () => open(cat, ok);
    x.onclick = () => { play('tap'); stop(true); };
    listen(document, 'keydown', e => { if (e.key === 'Escape' && !dlg && !document.querySelector('dialog[open]')) stop(true); });
    for (const el of [menu, $('bMe')]) listen(el, 'click', () => { if (!dlg) stop(); }, { capture: true }); // picked something else: she lets them go
  })();

  function open(cat, ok) {
    if (dlg || over) return; play('button'); read();
    const from = cat?.getBoundingClientRect() || { left: 0, top: 0, width: 0, height: 0 }; dlg = document.createElement('dialog'); dlg.id = 'aw'; dlg.setAttribute('aria-labelledby', 'awh');
    const face = (html, extra = '') => `<div class="a-fold"><div class="a-face">${html}<i class="a-shade"></i></div>${extra}</div>`, back = '<div class="a-back"></div>';
    dlg.innerHTML = `<div class="a-dim"></div><div class="a-scroll"><div class="a-col"><img class="a-peek" src="art/peek.webp" alt="" draggable="false">
      <button class="round a-x" aria-label="Close the letter">${cross}</button>
      <div class="a-paper">${face(svg('0 0 66 26', '<path d="M8 0l4 8 5-8zM42 0l5 8 4-8z" fill="#2c5261"/><path d="M10 9l-6 13M13 9l5 8M45 9l-5 9M48 9l7 14" fill="none" stroke="#dcc79a" stroke-width="1.800" stroke-linecap="round"/>', 'a-teeth') + letter[0], back)}${face(letter[1])}${face(letter[2] + '<i class="a-ear"></i>', back)}</div>
      <img class="a-peek a-toes" src="art/peek.webp" alt="" draggable="false"></div></div>`;
    document.body.append(dlg); dlg.showModal();
    const q = s => dlg.querySelector(s), all = s => [...dlg.querySelectorAll(s)], paper = q('.a-paper'), folds = all('.a-fold');
    let anims = [], timers = [], busy = false, leaving = false;
    const leave = to => { // 'home', or the id of the home button to press
      if (leaving) return; leaving = true; settle();
      const go = () => { stop(to === 'home' || to === 'hero1'); if (to === 'hero1') setTimeout(() => $(to).click(), still ? 0 : 320); else if (to !== 'home') $(to)?.click(); };
      if (still || to !== 'home') return go(); play('tap');
      const o = { duration: 190, easing: 'ease-in', fill: 'forwards' };
      q('.a-col').animate([{ transform: 'none' }, { transform: 'translateY(-10px)', offset: .25 }, { transform: 'translateY(105vh) rotate(5deg)' }], o); q('.a-dim').animate([{ opacity: 1 }, { opacity: 0 }], o).onfinish = go;
    };
    const settle = () => { timers.forEach(clearTimeout); anims.forEach(a => a.finish()); anims = []; busy = false; q('.a-env')?.remove(); };
    listen(dlg, 'cancel', e => { e.preventDefault(); leave('home'); }); listen(dlg, 'close', () => { if (!leaving) stop(); });
    q('.a-x').onclick = () => leave('home'); all('[data-go]').forEach(b => b.onclick = () => { play('button'); leave(b.dataset.go); });
    listen(q('.a-scroll'), 'click', e => { if (e.target === e.currentTarget || e.target === q('.a-col')) leave('home'); });
    // A tap while it is still unfolding opens it at once, and does nothing else.
    let eat = false;
    listen(dlg, 'pointerdown', e => { eat = busy && !e.target.closest('.a-x'); if (eat) settle(); }, { capture: true });
    listen(dlg, 'click', e => { if (eat && e.detail) { e.stopPropagation(); e.preventDefault(); } eat = false; }, { capture: true });
    listen(dlg, 'keydown', e => { if (busy && (e.key === 'Enter' || e.key === ' ') && !e.target.closest('.a-x')) { e.preventDefault(); settle(); } }, { capture: true });
    if (box) box.style.visibility = 'hidden';
    if (still) return;

    /* The envelope: out of her mouth, open, letter up, and away while the paper unfolds. */
    const env = document.createElement('div'); env.className = 'a-env'; env.setAttribute('aria-hidden', 'true');
    const line = 'fill="none" stroke="#d9bd8e" stroke-width="3" stroke-linejoin="round"';
    env.innerHTML = svg('0 0 330 198', '<rect width="330" height="198" rx="7" fill="#dcc598"/>') + svg('0 0 330 123', '<path d="M3 123 157 5q8-6 16 0l154 118z" fill="#ead7ae"/>', 'a-up') + '<div class="a-slip"></div>'
      + svg('0 0 330 198', `<path d="M0 6 165 116 330 6v185q0 7-7 7H7q-7 0-7-7z" fill="#f8ecd3"/><path d="M4 195 132 95M326 195 198 95" ${line}/>`)
      + svg('0 0 330 123', `<path d="M7 0h316q7 0 7 6L174 117q-9 7-18 0L0 6q0-6 7-6z" fill="#fdf3df"/><path d="M1 6 156 117q9 7 18 0L329 6" ${line.replace('"3"', '"6"')}/><path d="M66 0l7 13 8-13zM118 0l8 13 7-13z" fill="#5b4a3f"/><g class="a-seal"><path d="${HEART}" transform="translate(165 108) scale(2.100)" fill="#dc2f45" stroke="#fff6e0" stroke-width="1.500"/></g>`, 'a-down');
    q('.a-dim').after(env); const [, up, slip, , down] = env.children;
    const A = (el, frames, delay, duration, easing = 'ease-out', fill = 'both') => { if (!el) return; const a = el.animate(frames, { delay, duration, easing, fill }); anims.push(a); return a; };
    const er = env.getBoundingClientRect(), mid = folds[1].getBoundingClientRect(), pr = paper.getBoundingClientRect(), side = folds[0].getBoundingClientRect().right <= mid.left + 1;
    const dx = from.left + from.width * .453 - er.left - er.width / 2, dy = from.top + from.height * .585 - er.top - er.height / 2, k = ok ? from.width * .307 / er.width : .3;
    const inFrom = `translate(${ok ? dx : 0}px,${ok ? dy : innerHeight / 2}px) rotate(-10.300deg) scale(${k})`;
    busy = true;
    A(q('.a-dim'), [{ opacity: 0 }, { opacity: 1 }], 0, 200);
    A(env, [{ transform: inFrom, easing: 'cubic-bezier(.3,.7,.4,1)' }, { transform: 'rotate(2.500deg) scale(1.050)', offset: .72 }, { transform: 'none' }], 0, 310);
    A(q('.a-seal'), [{ transform: 'none' }, { transform: 'scale(.8)' }, { transform: 'scale(1.250)' }, { transform: 'none' }], 250, 150);
    A(down, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(90deg)' }], 360, 90, 'ease-in');
    A(up, [{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(8deg)', offset: .7 }, { transform: 'none' }], 450, 130);
    A(slip, [{ transform: 'none' }, { transform: 'translateY(-106%)', offset: .8 }, { transform: 'translateY(-100%)' }], 480, 210, 'cubic-bezier(.3,.6,.4,1)');
    // The real letter takes over from the folded sheet, in the very same spot, and opens along its own creases.
    const sx = er.width * .9 / mid.width, sy = er.height * .9 / mid.height, mx = mid.left + mid.width / 2, my = mid.top + mid.height / 2;
    paper.style.transformOrigin = `${mx - pr.left}px ${my - pr.top}px`;
    A(paper, [{ opacity: 0 }, { opacity: 1 }], 688, 1, 'linear'); A(slip, [{ opacity: 1 }, { opacity: 0 }], 690, 1, 'linear');
    A(paper, [{ transform: `translate(${er.left + er.width / 2 - mx}px,${er.top - er.height * .4 - my}px) scale(${sx},${sy})` }, { transform: 'none' }], 690, 300, 'cubic-bezier(.3,1.250,.5,1)', 'backwards');
    A(env, [{ transform: 'none' }, { transform: `translateY(${innerHeight * .5 + er.height * 1.5}px) rotate(9deg)` }], 700, 280, 'cubic-bezier(.5,0,.9,.6)', 'forwards');
    const turn = side ? 'rotateY' : 'rotateX', sign = side ? 1 : -1;
    [[folds[0], 177 * sign, 770], [folds[2], -177 * sign, 880]].forEach(([el, deg, at]) => {
      A(el, [{ transform: `${turn}(${deg}deg)` }, { transform: `${turn}(${-deg * .06}deg)`, offset: .74 }, { transform: `${turn}(0deg)` }], at, 330, 'cubic-bezier(.4,.1,.4,1)', 'backwards');
      A(el.querySelector('.a-shade'), [{ opacity: .3 }, { opacity: 0 }], at + 130, 200, 'ease-out', 'backwards');
    });
    all('.a-news li').forEach((el, i) => { const r = getComputedStyle(el).transform; A(el, [{ transform: 'scale(0) rotate(-12deg)' }, { transform: r === 'none' ? 'none' : r }], 960 + Math.min(i, 5) * 55, 250, 'cubic-bezier(.2,1.6,.4,1)', 'backwards'); });
    for (const [el, t, a, b] of [[q('.a-peek'), 1080, 0, 1], [q('.a-toes'), 1270, 0, 1], [down, 449, 1, 0], [up, 449, 0, 1]]) A(el, [{ opacity: a }, { opacity: b }], t, 1, 'linear'); // each only while it has a part to play
    A(q('.a-peek'), [{ transform: 'translateY(90%)' }, { transform: 'translateY(-4%)', offset: .7 }, { transform: 'none' }], 1080, 260, 'ease-out', 'backwards');
    A(q('.a-toes'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.150)', offset: .7 }, { transform: 'none' }], 1270, 140, 'ease-out', 'backwards');
    A(q('.a-sign svg'), [{ transform: 'scale(2.400)', opacity: 0 }, { transform: 'scale(.86)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], 1240, 190, 'ease-in', 'backwards');
    A(q('.a-x'), [{ opacity: 0 }, { opacity: 1 }], 100, 150);
    for (const [t, s] of [[360, 'tap'], [700, 'zoom'], [1370, 'place']]) timers.push(setTimeout(play, t, s));
    timers.push(setTimeout(settle, 1460));
  }
}

const sign = `<div class="a-sign"><span>Love, Pepper</span>${svg('-28 -28 56 56', toes.replace(/<ellipse/g, '<ellipse fill="#24121f"'))}</div>`;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);

const picture = p => /\.webp$/.test(p) ? `<img src="art/${esc(p.slice(0, -5))}.webp" alt="">` : svg('0 0 64 64', PICS[p] || PICS['']);

export const putAway = () => live?.();
export function news(ctx, { title, items }, how) {
  deliver(ctx, {
    ...how, label: 'Open the letter from Pepper', call: ['You have mail.', 'Open it.<br>My mouth is full.'],
    letter: [
      `<h2 id="awh" tabindex="-1" autofocus>${esc(title)}</h2><p>${items.every(i => i.soon) ? 'I’m still working on these, so for now you can only look.' : items[0].soon ? 'You nap, I work. First what’s coming, then what you can try today.' : items.length === 1 && items[0].alone ? esc(items[0].alone) : items.length === 1 ? 'You nap, I work. Tap it and try it.' : 'You nap, I work. Tap one and try it.'}</p>`,
      `<ul class="a-news">${items.map((it, i) => it.soon ? `<li style="--r:${[-.8, .7, -.5][i % 3]}deg"><div class="a-item a-soon" style="--f:${esc(it.color)}">${picture(it.pic)}<span><b>${esc(it.name)}</b>${esc(it.text)}</span><span class="a-tag">Coming soon</span></div></li>` : `<li style="--r:${[-.8, .7, -.5][i % 3]}deg"><button class="a-item" data-go="${esc(it.button)}" style="--f:${esc(it.color)}">${picture(it.pic || '')}<span><b>${esc(it.name)}</b>${esc(it.text)}</span><span class="a-tag">${esc(it.go)}</span></button></li>`).join('')}</ul>`,
      `${sign}<button class="btn" data-go="home">Thanks, Pepper</button>`]
  });
}
