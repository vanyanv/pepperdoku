// Pepper says hello to a new player on the home screen itself: she peeks over the menu, asks to be petted, lets them pick plain or patterned quilts, then pats Play.
// There is only one of her, so the big Pepper leaves her ledge while she peeks elsewhere.
import { paintQuilt } from './quilt.js';

const $ = id => document.getElementById(id);
const EDGE = .826; // where her chest meets the edge she holds, as a share of the peek picture
const BACK = 'cubic-bezier(.2,1.5,.4,1)', OUT = 'cubic-bezier(.2,.8,.3,1)', IN = 'cubic-bezier(.6,0,.9,.5)';

/* Layers inside #home (styles in index.html): dim 4, her body 5, the live button 6, her paws 7, words 8. The wrapper makes no stacking
   context, so the real button can sit between her body and her paws. */
const wait = ms => new Promise(r => setTimeout(r, ms));
const make = (cls, tag = 'div', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
let live = null; // only one hello at a time; holds what ends it

/* steps: { el, html, button, skip, big, pat, onTry, onPick } played one after the other. el null = she peeks over the menu itself.
   onPick: the step is a question, so only its answers (data-pick) lead on. */
async function tour(ctx, steps) {
  if (live) return; live = () => close(true);
  const { audio, calm } = ctx, home = $('home'), menu = $('menu'), pet = $('pet'), hero = $('hero1');
  const box = make(); box.id = 'cw';
  const dim = make('c-dim'), win = make('c-win'), body = make('', 'img'), pawL = make('c-paw c-pawl', 'img'), pawR = make('c-paw c-pawr', 'img'), full = make('c-full', 'img'), say = make('c-say', 'section');
  for (const i of [body, pawL, pawR]) { i.src = 'art/peek.webp'; i.alt = ''; i.draggable = false; } full.alt = ''; full.draggable = false;
  win.append(body); say.tabIndex = -1; say.setAttribute('role', 'dialog'); say.setAttribute('aria-labelledby', 'cwT'); say.setAttribute('aria-describedby', 'cwP'); box.append(dim, win, pawL, pawR, full, say);

  let at = -1, gen = 0, fast = calm, settled = false, over = false, tapped = false, keys = false, where = 'home', geo = null, lifted = null, petT = 0;
  const waits = new Set(), anims = new Set();
  const pause = ms => fast ? Promise.resolve() : new Promise(r => { const w = { r, t: setTimeout(() => { waits.delete(w); r(); }, ms) }; waits.add(w); });
  const run = (el, frames, duration, o = {}) => { const a = el.animate(frames, { duration, easing: OUT, fill: 'backwards', ...o }); if (fast) a.finish(); else { anims.add(a); a.onfinish = a.oncancel = () => anims.delete(a); } return a; };
  const hurry = () => { fast = true; for (const w of waits) { clearTimeout(w.t); w.r(); } waits.clear(); for (const a of [...anims]) a.finish(); anims.clear(); };
  const play = (...a) => { if (tapped) audio.play(...a); };
  const seen = (e, on) => { e.style.visibility = on ? 'visible' : 'hidden'; };
  // Places come from the layout, not from the screen, so a bounce in progress never moves her.
  const rect = e => { let x = 0, y = 0; for (let n = e; n && n !== home; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y, w: e.offsetWidth, h: e.offsetHeight }; };

  /* ----- the big Pepper on her ledge ----- */
  async function petOff() { // a hop, then down behind the menu
    if (where !== 'home') return; where = 'none';
    pet.classList.remove('c-lift'); const a = run(pet, ['none', 'scale(1.03,.94)', 'translateY(-30%) scale(.98,1.03)'].map(transform => ({ transform })), 170, { fill: 'both' }); await pause(170);
    pet.style.zIndex = 0; const b = run(pet, [{ transform: 'translateY(-30%) scale(.98,1.03)' }, { transform: 'translateY(105%)' }], 170, { fill: 'both', easing: IN }); await pause(170); pet.style.visibility = 'hidden'; a.cancel(); b.cancel();
  }
  async function petOn() {
    if (where === 'home') return; where = 'home'; pet.style.visibility = '';
    pet.style.zIndex = 0; const a = run(pet, [{ transform: 'translateY(105%)' }, { transform: 'translateY(-30%) scale(.98,1.03)' }], 210, { fill: 'both' }); await pause(210);
    pet.style.zIndex = ''; const b = run(pet, ['translateY(-30%) scale(.98,1.03)', 'none', 'scale(1.03,.93)', 'none'].map(transform => ({ transform })), 260, { easing: 'ease-in-out' }); a.cancel(); await pause(110); play('place'); await pause(150); void b;
  }

  /* ----- the peeking Pepper ----- */
  function measure(s) {
    const vw = home.clientWidth, vh = home.clientHeight, hem = rect(menu).y, want = s.big ? Math.min(250, vw * .56, vh * .34) : Math.min(176, vw * .42, vh * .24);
    if (!s.el) return { edge: hem, size: want, x: vw / 2 };
    const r = rect(s.el), kids = [...s.el.children].filter(k => !/^c-/.test(k.className) && k.offsetWidth).map(rect), text = kids.length ? Math.min(...kids.map(k => k.y)) : r.y + r.h, row = r.y - hem < 40 && r.y >= hem;
    const x = kids.length ? kids.reduce((a, k) => a + k.x + k.w / 2, 0) / kids.length : r.x + r.w / 2;
    // Her paws must not cover the word. On the top row she can hold the hem instead, a little higher.
    let edge = r.y, size = want; const fit = () => (text - 1 - edge) / (1 - EDGE); if (fit() < size && row) edge = hem; size = Math.min(size, Math.max(96, fit()));
    return { edge, size, x: Math.max(size * .46, Math.min(vw - size * .45, x)) };
  }
  function put(s) {
    geo = measure(s); const { edge, size, x } = geo, l = Math.round(x - size / 2), t = Math.round(edge - size * EDGE);
    for (const e of [win, pawL, pawR, full]) { e.style.left = l + 'px'; e.style.top = t + 'px'; e.style.width = size + 'px'; } for (const e of [body, pawL, pawR, full]) e.style.height = size + 'px'; body.style.width = size + 'px'; win.style.height = edge - t + 'px';
    geo.cat = { x: l + size * .06, y: t + size * .13, w: size * .88, h: size * .87 }; geo.head = x;
  }
  async function peekOn(s) {
    where = 'peek'; put(s); if (s.el) lift(s.el); seen(full, false); for (const e of [win, pawL, pawR]) seen(e, true);
    const hook = [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.25)' }, { transform: 'none' }];
    run(pawL, hook, 170); run(pawR, hook, 170, { delay: 70 }); play('place');
    run(body, ['translateY(88%)', 'translateY(-4%) scale(.98,1.03)', 'translateY(1.5%) scale(1.01,.98)', 'none'].map(transform => ({ transform })), 430, { delay: 110, easing: 'ease-out' });
    await pause(330);
  }
  async function peekOff() {
    if (where !== 'peek') return; where = 'none'; for (const e of [win, pawL, pawR]) seen(e, true); seen(full, false); pawR.classList.remove('c-whole');
    const a = [run(body, ['none', 'translateY(-4%)', 'translateY(90%)'].map(transform => ({ transform })), 190, { fill: 'both', easing: IN }), ...[pawL, pawR].map(p => run(p, [{ transform: 'none' }, { transform: 'scaleY(0)' }], 90, { fill: 'both', delay: 100 }))];
    await pause(190); for (const e of [win, pawL, pawR]) seen(e, false); a.forEach(x => x.cancel()); drop();
  }
  const breathe = () => { if (where === 'peek') { ctx.pose(full, 'peek'); full.style.visibility = 'visible'; const swap = () => { if (where === 'peek' && full.style.visibility === 'visible' && !steps[at]?.pat) for (const e of [win, pawL, pawR]) seen(e, false); }; full.decode?.().then(swap, swap); } }; // the same still, then her loop
  async function pat(my, el) { pawR.classList.add('c-whole'); // one paw comes down on the button, and the button feels it
    for (let k = 0; k < 3; k++) {
      if (my !== gen || calm) return; run(pawR, [{ transform: 'none' }, { transform: 'translateY(-15%) rotate(-9deg)', offset: .5, easing: IN }, { transform: 'scaleY(1.15)', offset: .74 }, { transform: 'none' }], 360);
      await pause(265); if (my !== gen) return; play('tap'); run(el, [{ transform: 'none' }, { transform: 'translateY(2px) scale(.97)' }, { transform: 'none' }], 170); await pause(k === 1 ? 420 : 150);
    }
  }

  /* ----- the live button ----- */
  function reach(el) { // only the thing she shows, and her own words, can be used
    for (const e of home.children) if (e !== box) e.inert = !(el && e.contains(el)); for (const e of menu.children) e.inert = e !== el;
  }
  function lift(el) { lifted = el === hero ? pet : el; lifted.classList.add('c-lift'); }
  function drop() { lifted?.classList.remove('c-lift'); lifted = null; }
  /* ----- her words ----- */
  const words = s => { say.innerHTML = s.html + (s.button || s.skip ? `<div class="c-foot">${s.skip ? `<button class="c-skip">${s.skip}</button>` : ''}${s.button ? `<button class="btn">${s.button}</button>` : ''}</div>` : ''); const b = say.querySelector('.btn'); if (b) b.onclick = e => { e.stopPropagation(); advance(); }; const k = say.querySelector('.c-skip'); picks(s); if (k) k.onclick = e => { e.stopPropagation(); play('button'); close(); }; };
  function picks(s) { // two little quilts, painted the way the board is
    for (const b of say.querySelectorAll('[data-pick]')) {
      const c = b.firstChild, w = c.width = c.height = 104 * Math.min(3, Math.ceil(devicePixelRatio || 1)); c.getContext('2d').drawImage(paintQuilt(4, 'aabbacbbccdbcddd', w, b.dataset.pick), 0, 0);
      b.onclick = e => { e.stopPropagation(); if (over || steps[at] !== s || s.done) return; s.done = settled = true; s.onPick(b.dataset.pick); advance(); };
    }
  }
  function place(s) {
    const vw = home.clientWidth, vh = home.clientHeight, w = say.offsetWidth, h = say.offsetHeight, cat = geo.cat, gap = 17, pad = 10, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), keep = [cat]; let pre = [];
    if (s.el && s.el !== hero) keep.push(rect(s.el));
    const cx = clamp(geo.head - w * .5, pad, vw - w - pad), cy = clamp(cat.y + cat.h * .3 - h / 2, pad, geo.edge - h - pad), add = (x, y, tail) => pre.push({ x, y, tail });
    add(cx, cat.y - gap - h, 'down'); add(cat.x + cat.w + gap, cy, 'left'); add(cat.x - gap - w, cy, 'right');
    const cost = p => keep.reduce((a, k) => a + Math.max(0, Math.min(p.x + w, k.x + k.w) - Math.max(p.x, k.x)) * Math.max(0, Math.min(p.y + h, k.y + k.h) - Math.max(p.y, k.y)), 0) + 1e4 * (Math.max(0, pad - 4 - p.y) + Math.max(0, pad - 4 - p.x) + Math.max(0, p.x + w - vw + pad - 4) + Math.max(0, p.y + h - vh));
    const p = pre.reduce((a, b) => cost(b) < cost(a) ? b : a), tx = clamp(geo.head - p.x, 30, w - 30), ty = clamp(cat.y + cat.h * .4 - p.y, 30, h - 30);
    say.dataset.tail = p.tail; say.style.left = Math.round(p.x) + 'px'; say.style.top = Math.round(p.y) + 'px'; say.style.setProperty('--tx', tx + 'px'); say.style.setProperty('--ty', ty + 'px');
    say.style.transformOrigin = { down: `${tx}px 100%`, left: `0 ${ty}px`, right: `100% ${ty}px` }[p.tail];
  }
  function speak(s) {
    words(s); place(s); seen(say, true); run(say, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], 260); play('tap');
    say.focus({ preventScroll: true });
  }
  async function hush() { if (say.style.visibility !== 'visible') return; const a = run(say, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], 90, { fill: 'both', easing: 'ease-in' }); await pause(90); seen(say, false); a.cancel(); }

  /* ----- one step after another ----- */
  async function go(i) {
    clearTimeout(petT); hurry(); const my = ++gen, s = steps[i]; at = i; settled = false; fast = calm; await null; await null; if (my !== gen) return; // what was still moving has ended by now
    reach(s.el); hush(); if (where === 'peek') await peekOff(); else { drop(); await (s.el === hero ? null : petOff()); } if (my !== gen) return;
    const onPet = s.el === hero;
    if (onPet) {
      dim.style.opacity = 0; await petOn(); if (my !== gen) return; lift(hero); const r = rect(pet); geo = { edge: r.y + r.h, head: r.x + r.w * .15, cat: { x: r.x, y: r.y + r.h * .02, w: r.w, h: r.h } };
    }
    dim.style.opacity = 1;
    if (!onPet) { await peekOn(s); if (my !== gen) return; }
    speak(s); await pause(170); if (my !== gen) return; settled = true; await pause(90); if (my !== gen) return;
    if (s.pat && s.el) pat(my, s.el); else breathe();
  }
  function advance() {
    if (over) return; if (!settled || steps[at].onPick && !steps[at].done) return hurry(); play('button');
    if (at + 1 < steps.length) go(at + 1); else close();
  }
  async function close(gone) { // gone = the player went somewhere, so nothing needs to be seen
    if (over) return; over = true; clearTimeout(petT); const last = steps[at]?.el; hurry(); gen++; fast = calm || gone; removeEventListener('keydown', key, true); removeEventListener('resize', moved); removeEventListener('pointerdown', touched, true); for (const [e, t, f] of offs) e.removeEventListener(t, f, true);
    for (const e of [...home.children, ...menu.children]) e.inert = false; for (const e of [dim, say]) e.style.pointerEvents = 'none'; dim.style.opacity = 0; await null; await null;
    if (keys && !gone) (last || $('bPlay')).focus({ preventScroll: true });
    hush(); await peekOff(); drop(); await petOn(); if (!fast) await wait(60);
    pet.style.zIndex = pet.style.visibility = menu.style.position = ''; box.remove(); live = null;
  }

  /* ----- what the player does ----- */
  const key = e => {
    keys = true; if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); play('tap'); close(); } else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === say || e.key === 'ArrowRight') { e.preventDefault(); advance(); }
  };
  const touched = () => { tapped = true; keys = false; };
  let still = 0; const moved = () => { cancelAnimationFrame(still); still = requestAnimationFrame(() => { if (over || at < 0) return; hurry(); setTimeout(() => { if (over || say.style.visibility !== 'visible') return; const s = steps[at]; if (s.el === hero) { const r = rect(pet); geo = { edge: r.y + r.h, head: r.x + r.w * .15, cat: { ...r, y: r.y + r.h * .02 } }; } else put(s); place(s); }, 30); }); };
  const offs = [], on = (e, t, f) => { e.addEventListener(t, f, true); offs.push([e, t, f]); };
  for (const { el } of steps) if (el) on(el, 'click', () => {
    if (over || steps[at]?.el !== el) return; if (el !== hero) return void close(true); // Play does the rest itself
    tapped = true; steps[at].onTry?.();
  });
  // Being stroked for a while counts too, before the finger comes up.
  let holdT = 0; on(hero, 'pointerdown', () => { if (steps[at]?.el !== hero) return; clearTimeout(holdT); clearTimeout(petT); holdT = setTimeout(() => { const s = steps[at]; if (!over && s?.el === hero) s.onTry?.(true); }, 600); });
  for (const t of ['pointerup', 'pointercancel']) on(hero, t, () => { clearTimeout(holdT); const s = steps[at]; if (s?.el === hero && s.done) s.after?.(); });
  dim.onclick = say.onclick = advance;
  addEventListener('keydown', key, true); addEventListener('resize', moved); addEventListener('pointerdown', touched, true);

  const api = {
    reply(s, html, button) { if (s.done || over) return false; s.done = true; hurry(); fast = calm; s.html = html; s.button = button; if (!button) s.skip = ''; words(s); place(s); run(say, ['scale(.94)', 'scale(1.04)', 'none'].map(transform => ({ transform })), 220); if (!calm) hearts(); return true; },
    later(ms) { clearTimeout(petT); const my = gen; petT = setTimeout(() => { if (my === gen && !over) { settled = true; advance(); } }, ms); },
  };
  function hearts() { for (let k = 0; k < 5; k++) { const h = make('heart c-heart', 'i'), x = geo.head + 8 + (k - 2) * 20, y = geo.cat.y + geo.cat.h * .35, z = .8 + k % 3 * .25; box.append(h); h.animate([{ transform: `translate(${x}px,${y}px) scale(.2)`, opacity: 0 }, { transform: `translate(${x + (k - 2) * 7}px,${y - 34}px) rotate(${(k - 2) * 8}deg) scale(${z * 1.1})`, opacity: 1, offset: .25 }, { transform: `translate(${x + (k - 2) * 15}px,${y - 120}px) rotate(${(k - 2) * 12}deg) scale(${z})`, opacity: 0 }], { duration: 1000 + k * 90, delay: k * 50, easing: 'ease-out', fill: 'backwards' }).onfinish = () => h.remove(); } }
  steps.api = api;

  menu.style.position = 'relative'; home.append(box); reach(steps[0].el);
  await Promise.race([Promise.all([body, pawL, pawR].map(i => i.decode?.().catch(() => { }))), wait(1500)]); if (over) return; go(0);
}

export const endHello = () => live?.();

export function welcome(ctx) {
  const hero = $('hero1'), pet = { el: hero, button: 'Maybe later', skip: 'Skip', html: '<h2 id="cwT">Pet me?</h2><p id="cwP">Just a little one, right here on the head.</p>' };
  pet.onTry = held => { if (steps.api.reply(pet, '<h2 id="cwT">Prrrr</h2><p id="cwP" role="status">I like you already.</p>', '') || !held) if (!held) steps.api.later(1900); };
  pet.after = () => steps.api.later(1900);
  const steps = [
    { el: null, big: true, button: 'Hi, Pepper!', skip: 'Skip', html: '<h2 id="cwT">Hi, I’m Pepper</h2><p id="cwP">I’m a cat. Mostly I nap, and mostly on quilts.</p>' }, pet,
    { el: null, onPick: ctx.quilts, html: '<h2 id="cwT">Pick a quilt</h2><p id="cwP">Which is easier on your eyes? You can swap it in Settings.</p><div class="c-pick"><button data-pick="plain"><canvas aria-hidden="true"></canvas>Plain</button><button data-pick="bold"><canvas aria-hidden="true"></canvas>Patterned</button></div>' },
    { el: $('bPlay'), pat: true, skip: 'Not now', html: '<h2 id="cwT">Now come find me</h2><p id="cwP">I’m hiding in every patch of the quilt. Tap Play!</p>' }];
  tour(ctx, steps);
}
