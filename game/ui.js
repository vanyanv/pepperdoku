// The pieces every screen is made of. Same names and behavior as in the approved prototype.
//
// A screen registers itself:  VIEW.name = (...args) => ({ ink, cls, title, note, back, body, acts: [[label, fn, cls]], wire(section) })
// and opens with go('name', ...args). `title`, `note` and `body` are HTML: anything a player typed goes through esc() first.
// `body` is wrapped in <div class="in">. Upright that wrapper isn't there (display: contents); on a phone on its side it is the
// left panel, a container of its own with --slab: 0, and the slab and buttons stand beside it. So size art with cqw and cqh, and it fits both.
//
// ui.js imports nothing. main.js hands over the rest once: link({ E, people, cards, audio, native }).

let D = {}; // engine, people, cards, audio, native
export const link = o => { D = { ...D, ...o }; };
export const $ = s => document.querySelector(s), app = $('#app'), INK = k => k.startsWith('var(') || k[0] === '#' ? k : `var(--${k})`;
export const calm = matchMedia('(prefers-reduced-motion:reduce)');
/** A phone on its side: the picture on the left, the words and buttons on the right. The same query as in app.css. */
export const land = matchMedia('(max-height:540px) and (min-aspect-ratio:1/1)');
/** For anything that comes from the server, another player or an input: safe inside HTML and attributes. */
export const esc = t => String(t ?? '').replace(/[&<>"'`]/g, c => `&#${c.charCodeAt(0)};`);

/* ---------- where the pictures are ---------- */
/** Pepper's poses: curl, sit, sit2, run, run2, party, yarn, wave, box, mail, puzzled, shy. */
const POSE = { box: 'b-box.webp', curl: 'b-curl.webp', mail: 'b-mail.webp', party: 'b-party.webp', puzzled: 'b-puzzled.webp', run: 'b-run.webp', run2: 'b-run2.webp', shy: 'b-shy.webp', sit: 'b-sit.webp', sit2: 'b-sit2.webp', wave: 'b-wave.webp', yarn: 'b-yarn.webp' }; // whole names, so the build can put its own in
export const poseOf = n => POSE[n];
/** Pepper in an outfit: the big picture, and her head for lists, the calendar and the board. */
export const fitOf = (id = worn()) => `fit/${id}.webp`, headOf = (id = worn()) => `fit/${id}-h.webp`;
export const worn = () => D.cards?.wear || 'none';

/* ---------- printed marks ---------- */
const uri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const X = (d, c = '#0f0d0e') => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="${c}" d="${d}"/></svg>`);
const cuts = ['M4 9L10 4 20 15 30 4 36 9 26 20 36 31 30 36 20 25 9 36 4 30 15 20z', 'M5 8L9 4 20 14 31 5 36 11 26 20 35 30 31 36 20 26 10 36 4 31 14 20z', 'M4 10L9 5 20 15 31 4 35 9 25 20 36 30 31 35 20 25 10 35 5 31 15 20z'];
cuts.forEach((d, i) => app.style.setProperty(`--x${i + 1}`, X(d))); app.style.setProperty('--xw', X(cuts[0], '#fff')); app.style.setProperty('--tick', uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M2 10l6 6L18 4" fill="none" stroke="#fff" stroke-width="4"/></svg>'));
export const CLOSE = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 4l24 24M28 4L4 28" stroke="currentColor" stroke-width="7"/></svg>';
export const HEART = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>';
export const FISH = '<svg class="fish" viewBox="0 0 30 22" aria-hidden="true"><path fill="#ffbe14" stroke="#0f0d0e" stroke-width="2.5" d="M2 11L10 3h9l5 5 5-5v16l-5-5-5 5h-9z"/><path fill="#0f0d0e" d="M8 8h4v4H8z"/></svg>';
export const PAW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#0f0d0e" d="M5 12l3-3h4l3 3v4l-2 2-3-1-3 1-2-2zM1 7l2-2 2 2v3L3 11 1 9zM5 3l2-2 2 2v3L7 7 5 6zM11 3l2-2 2 2v3l-2 1-2-1zM15 7l2-2 2 2v2l-2 2-2-1z"/></svg>';
/** The seven naps of the daily, `n` of them found. */
export const seven = n => `<span class="seven" role="img" aria-label="${n} of 7 naps found">${Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on' : ''}">${PAW}</i>`).join('')}</span>`;

/* ---------- type that fills a box: the width axis first, then a small squash ---------- */
// How wide every letter is at 1000 px and width 50, 100 and 150 (it is a straight line in between). Knowing this, text is
// fitted by arithmetic: one read of the box, one write, and no layout in between. Letters the font lacks are measured.
const ADV = {"0":[373,672,971], "1":[328,634,941], "2":[372,688,1005], "3":[366,684,1001], "4":[402,678,955], "5":[366,678,989], "6":[366,684,1003], "7":[322,613,903], "8":[367,675,984], "9":[366,687,1009], " ":[100,263,425], "!":[221,307,394], "\"":[249,344,438], "#":[545,851,1157], "$":[379,701,1023], "%":[470,824,1179], "&":[484,879,1275], "'":[146,212,278], "(":[238,412,587], ")":[238,418,598], "*":[245,333,420], "+":[243,330,416], ",":[206,350,494], "-":[235,495,754], ".":[190,281,371], "/":[278,559,840], ":":[191,286,382], ";":[206,337,468], "<":[245,463,682], "=":[236,330,424], ">":[244,463,682], "?":[391,700,1009], "@":[527,1005,1483], "AÀÁÂÃÄÅĀĂǞǺ":[380,787,1195], "B":[372,734,1097], "CÇĆ":[371,727,1084], "D":[371,728,1085], "EÈÉÊËĒ":[251,607,962], "F":[250,564,877], "GǴ":[373,753,1134], "H":[372,750,1128], "IÌÍÎÏĨĪ":[187,350,513], "J":[369,728,1087], "K":[383,704,1025], "LĹ":[254,553,853], "M":[605,1006,1408], "NÑŃǸ":[481,869,1258], "OQÒÓÔÕÖŌȪȬ":[369,749,1130], "P":[373,703,1033], "RŔ":[376,725,1074], "SŚ":[375,737,1100], "T":[311,690,1069], "UÙÚÛÜŨŪǕǗǛ":[373,755,1137], "V":[386,751,1116], "W":[609,1110,1610], "X":[404,753,1102], "Y¥ÝŸȲ":[399,771,1143], "ZŹ":[255,626,998], "[":[265,431,596], "\\":[327,577,827], "]":[265,431,597], "^":[260,433,607], "_":[333,701,1070], "`":[173,367,561], "aàáâãäåāǟǻ":[382,729,1076], "bp":[370,724,1079], "cçć":[376,683,990], "d":[370,732,1095], "eèéêëē":[375,724,1074], "f":[289,544,799], "gǵ":[371,734,1098], "h":[370,719,1068], "i":[190,332,474], "j":[195,348,502], "k":[391,697,1002], "lĺ":[185,333,481], "m":[555,1052,1550], "nñńǹ":[370,715,1060], "oòóôõöøōǿȫȭ":[370,726,1082], "q":[370,727,1083], "rŕ":[370,716,1062], "sś":[378,719,1060], "t":[280,567,855], "uùúûüũūǖǘǜ":[372,713,1055], "v":[392,696,1000], "w":[636,1049,1462], "x":[393,719,1046], "yýÿȳ":[407,696,985], "zź":[252,596,940], "{":[267,451,635], "|":[154,240,326], "}":[266,445,624], "~":[313,490,668], "¡":[191,277,363], "¢":[373,696,1019], "£":[422,690,957], "¤":[528,758,987], "¦":[154,239,325], "§":[349,707,1064], "¨":[253,491,729], "©":[458,811,1165], "ª":[233,397,561], "«":[533,789,1044], "¬":[304,540,777], "®":[442,772,1102], "¯":[194,500,806], "°":[151,166,181], "±":[243,332,421], "²":[194,411,628], "³":[193,419,646], "´":[172,360,548], "µ":[371,713,1054], "¶":[415,715,1016], "·":[190,286,382], "¸":[203,421,639], "¹":[172,379,587], "º":[257,384,511], "»":[535,791,1047], "¼":[527,1064,1602], "½":[510,1063,1616], "¾":[546,1103,1660], "¿":[390,679,967], "ÆǢǼ":[469,1076,1683], "Ð":[397,752,1107], "×":[271,350,429], "ØǾ":[368,734,1099], "Þ":[374,698,1023], "ß":[423,752,1080], "æǣǽ":[569,1157,1746], "ìíîïĩīı":[188,324,461], "ð":[370,726,1083], "÷":[256,337,417], "þ":[369,726,1083], "Œ":[436,1072,1707], "œ":[560,1172,1784], "‘’":[136,231,326], "“”":[273,416,558], "–":[269,556,843], "—":[313,660,1007], "…":[631,831,1031], "−":[206,285,364], "•":[197,329,460]};const adv = {}; for (const k in ADV) for (const c of k) adv[c] = ADV[k];
let probe;
/** The three widths of a text at 1 px, or null when a letter isn't in the font. */
function widths(t) { const o = [0, 0, 0]; for (const c of t) { const a = adv[c]; if (!a) return measured(t); o[0] += a[0]; o[1] += a[1]; o[2] += a[2]; } return o.map(v => v / 1000); }
function measured(t) { // a nickname in another script: the system's own letters, which don't stretch
  probe ??= document.createElement('canvas').getContext('2d'); let sum = [0, 0, 0], rest = ''; for (const c of t) if (adv[c]) sum = sum.map((v, i) => v + adv[c][i]); else rest += c;
  probe.font = '900 100px system-ui,sans-serif'; const w = probe.measureText(rest).width * 10.3; return sum.map(v => (v + w) / 1000);
}
const LB = w => .055 * (w - 50) / 100; // side bearing grows with the width axis
const sized = new WeakMap();
function draw(el, W, H) {
  const s = el.firstElementChild; if (!W || H < 8) { s.style.visibility = 'hidden'; sized.delete(el); return; }
  const t = s.textContent, was = sized.get(el), key = `${t}|${W}|${H}`; if (was === key) return; sized.set(el, key); if (!t) return;
  const tall = /[dfklhbt]/.test(t) ? .797 : .688, F = H / tall, m = widths(t).map((v, i) => v * F - F * LB(50 + i * 50) * 2);
  const w = W <= m[0] ? 50 : W >= m[2] ? 150 : W < m[1] ? 50 + 50 * (W - m[0]) / (m[1] - m[0]) : 100 + 50 * (W - m[1]) / (m[2] - m[1]);
  const real = w < 100 ? m[0] + (m[1] - m[0]) * (w - 50) / 50 : m[1] + (m[2] - m[1]) * (w - 100) / 50, sx = Math.min(1.3, W / real);
  s.style.cssText = `font-size:${F.toFixed(2)}px;font-stretch:${w.toFixed(1)}%;transform:translate(${((W - real * sx) / 2 - F * LB(w) * sx).toFixed(2)}px,${(H - F * .7775).toFixed(2)}px) scaleX(${sx.toFixed(4)})`;
}
/** Fits the text of a .fit box to that box. */
export function fit(el, text) { if (text != null && el.firstElementChild.textContent !== String(text)) el.firstElementChild.textContent = text; draw(el, el.clientWidth, el.clientHeight); }
/** Every .fit, title and card name inside `s`: first all reads, then all writes. */
export function refit(s = cur) {
  const f = [...s.querySelectorAll('.fit')].map(e => [e, e.clientWidth, e.clientHeight]), h = [...s.querySelectorAll('.slab b')].map(e => room(e)), k = [...s.querySelectorAll(BAND)].map(e => room(e));
  f.forEach(a => draw(...a)); h.forEach(a => narrow(...a, 112, 52)); k.forEach(a => narrow(...a, 84, 50));
}
const BAND = '.kard:not(.sm) .band>span:first-child';
const room = e => { const c = getComputedStyle(e); return [e, e.clientWidth || e.offsetWidth, parseFloat(c.fontSize), parseFloat(c.letterSpacing) || 0]; };
function narrow(e, W, size, gap, most, least) { // the widest it can be and still fit its box
  if (!W) return; const [a, b, c] = widths(e.textContent).map(v => v * size + gap * e.textContent.length), k = W * .97 - 1;
  const w = k >= c ? 150 : k > b ? 100 + 50 * (k - b) / (c - b) : k > a ? 50 + 50 * (k - a) / (b - a) : 50; e.style.fontStretch = Math.max(least, Math.min(most, Math.floor(w))) + '%';
}
/** A slab title keeps its size and narrows until it clears the corner button. */
export function head(e, t) { if (t) e.textContent = t; narrow(...room(e), 112, 52); }
/** The same for the names on cards. */
export const squeeze = s => [...s.querySelectorAll(BAND)].map(e => room(e)).forEach(a => narrow(...a, 84, 50));

/* ---------- bigger text: the phone's own setting, or the switch in Settings ---------- */
/** Every size of text that is read is written calc(17px * var(--tx)). Twice as large is the most. */
export function text() {
  const e = document.createElement('i'); e.style.cssText = 'position:absolute;visibility:hidden;font:-apple-system-body;height:1em;width:0'; document.body.append(e); const apple = CSS.supports('font', '-apple-system-body') ? parseFloat(getComputedStyle(e).fontSize) / 17 : 0; e.remove();
  const own = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, tx = Math.max(1, Math.min(2, Math.max(apple, own, D.E?.S.set.large ? 1.3 : 1)));
  app.style.setProperty('--tx', Math.round(tx * 100) / 100); app.classList.toggle('large', tx > 1.15); app.classList.toggle('huge', tx > 1.5); return tx;
}

/* ---------- what you feel and hear ---------- */
const BUZZ = { selection: 5, light: 10, success: [20, 50, 40], error: [30, 40, 50], warning: 60 }, SOUND = { selection: 'tap', light: 'button', success: 'star', error: 'wrong' };
/** kind: selection, light, success, error or warning. With a second value it is heard too. */
export function feel(kind, heard) {
  if (D.E?.S.set.buzz !== false) { const p = BUZZ[kind] || 8; if (D.native?.app) D.native.buzz(p); else try { navigator.vibrate?.(p); } catch { } }
  if (heard && SOUND[kind]) D.audio?.play(SOUND[kind]);
}

/* ---------- screens: a flat sheet of the next color slams over the last ---------- */
export let cur = $('#home');
let quiet = 0; /** A second tap of a double tap must not press what just arrived. */
export const hush = (ms = 320) => { quiet = Math.max(quiet, performance.now() + ms); };
for (const t of ['pointerdown', 'click']) app.addEventListener(t, e => { if (performance.now() < quiet && e.isTrusted && (t === 'pointerdown' ? !e.target.closest('#board,#pager') : e.detail && !e.target.closest('#board'))) { e.stopPropagation(); e.preventDefault(); } }, true);
const seen = []; /** fn(id, was) after every change of screen. */
export const onShow = fn => { seen.push(fn); };
export function show(id, back) {
  const a = cur, b = $('#' + id); if (a === b) return; hush(); cur = b; b.hidden = false; a.inert = true; b.inert = false; b.style.zIndex = 5; a.style.zIndex = 1;
  document.querySelectorAll('.scr').forEach(s => { if (s !== a && s !== b) s.hidden = true; }); refit(b);
  const an = b.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${back ? -100 : 100}%)` }, { transform: 'none' }], { duration: calm.matches ? 160 : 220, easing: calm.matches ? 'linear' : 'cubic-bezier(.3,.7,.1,1)' });
  an.onfinish = an.oncancel = () => { if (cur !== a) a.hidden = true; }; seen.forEach(f => f(id, a.id));
}
/** The color of the screen that was there leaves upwards, over whatever mid() puts underneath. */
export function wipe(ink, mid) {
  const w = $('#wipe'); w.style.background = ink; w.style.visibility = 'visible'; mid();
  w.animate(calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: calm.matches ? 160 : 220, easing: calm.matches ? 'linear' : 'cubic-bezier(.6,0,.9,.6)' }).onfinish = () => { w.style.visibility = 'hidden'; };
}
let tt = 0; /** A line at the top. ms 0 keeps it until the next one; an empty text takes it away. */
export const toast = (t, ms = 2600) => { const e = $('#toast'); clearTimeout(tt); e.textContent = t || ''; e.style.visibility = t ? 'visible' : 'hidden'; if (t && ms) tt = setTimeout(() => { e.style.visibility = 'hidden'; }, ms); };

/* ---------- the modules that are not needed on the home screen ---------- */
const MODS = { play: () => import('./play.js'), shop: () => import('./shop.js'), album: () => import('./album.js'), wardrobe: () => import('./wardrobe.js'), signin: () => import('./signin.js'), social: () => import('./social.js'), tour: () => import('./tour.js'), news: () => import('./news.js'), menus: () => import('./menus.js') };
const HOMES = { play: 'play end', shop: 'packs open treats stars haul odds', album: 'album one', wardrobe: 'wardrobe', signin: 'age young email code nick hi account gone guard', social: 'table who asks find stats review', tour: 'hello gift update', news: 'letter news', menus: 'levels month endless pictures settings privacy hidden' };
const where = {}; for (const m in HOMES) for (const v of HOMES[m].split(' ')) where[v] = m;
const loaded = {};
/** The module, loaded once. Rejects when it can't be reached, and the next call tries again. */
export const lazy = name => loaded[name] ??= MODS[name]().catch(e => { delete loaded[name]; throw e; });
/** The same, for something a player pressed: says so when it takes long or fails, and then resolves to null. */
export async function need(name) { const t = setTimeout(() => toast('One moment…', 0), 350); let m = null, no = false; try { m = await lazy(name); } catch (e) { no = true; console.error(e); } clearTimeout(t); if (no) toast('That did not load. Check your connection and try again.', 4000); else if ($('#toast').textContent === 'One moment…') toast(''); return m; }

/* ---------- every other screen: one shape, a poster with a black slab ---------- */
export const VIEW = {};
const backs = {}; /** Where the back gesture leads from a screen that go() doesn't make: backs of play, end and the like. */
export const setBack = (id, fn) => { backs[id] = fn; };
/** What the corner button, Escape and the phone's back gesture do: closes a sheet first, then leaves the screen. False when there is nothing to go back to. */
export function goBack() { if (!$('#sheet').hidden) { shut(); return true; } if (cur.id === 'home') return false; const f = backs[cur.id]; if (f === null) return true; (f || (() => home()))(); return true; }
const buttons = acts => `<div class="acts">${acts.map(([t, , c = '']) => `<button class="${c}" ${c === 'off' ? 'aria-disabled="true"' : ''} ${c === 'sel' ? 'aria-pressed="true"' : ''}>${t}</button>`).join('')}</div>`;
let trip = 0;
/** Opens VIEW[id](...args) and returns its section. When its module is still on the way it returns a promise of that. */
export function go(id, ...args) {
  const my = ++trip; if (!VIEW[id]) return need(where[id]).then(m => m && my === trip ? VIEW[id] ? go(id, ...args) : console.error('No screen ' + id) : null);
  closeSheet(); const v = VIEW[id](...args), s = $('#' + id) || app.insertBefore(Object.assign(document.createElement('section'), { id, hidden: true }), $('#wipe')); if (!v) return null; s.className = `scr${v.acts ? ' has' : ''} ${v.cls || ''}`; s.style.setProperty('--ink', INK(v.ink)); s.style.setProperty('--an', v.acts?.length || 0); backs[id] = v.back; hush();
  s.innerHTML = `<div class="in">${v.body || ''}</div>${v.title ? `<div class="slab"><b role="heading" aria-level="1" tabindex="-1">${v.title}</b><i>${v.note || ''}</i></div>` : ''}${v.acts ? buttons(v.acts) : ''}${v.back === null ? '' : `<button class="corner" aria-label="Back">${CLOSE}</button>`}`;
  s.querySelectorAll(':scope>.acts button').forEach((b, i) => { b.onclick = () => { feel('light', 1); v.acts[i][1](b); }; });
  const b = s.querySelector(':scope>.corner'), sb = s.querySelector('.slab b'); if (b) b.onclick = v.back || (() => home());
  if (cur === s) refit(s); else show(id); roomy(s); if (sb && !s.querySelector('form')) sb.focus({ preventScroll: true }); v.wire?.(s); return s;
}
/** With large text the slab grows until its note fits. */
export function roomy(s) { const e = s.querySelector(':scope>.slab'); s.style.removeProperty('--more'); if (!e || land.matches) return; const over = e.scrollHeight - e.clientHeight; if (over > 1) { s.style.setProperty('--more', over + 'px'); refit(s); } }
export const each = (s, q, f) => s.querySelectorAll(q).forEach((e, i) => { e.onclick = () => f(e, i); });
export const some = (n, one, many = one + 's') => `${(Number(n) || 0).toLocaleString('en-US')} ${n === 1 ? one : many}`;

/* ---------- Pepper ---------- */
/** Pepper in an outfit. Her eyes are in the same place in every picture. */
export const pep = (id = worn(), now = '') => `<span class="pep ${now}" data-pep><img src="${fitOf(id)}" alt="">${id === 'none' ? '<img class="shut" src="fit/none2.webp" alt="">' : ''}</span>`;
export const still = (img, a, w, l, b) => `<span class="cat" style="--w:${w};--a:${a};--l:${l};--b:${b}"><img src="${img}" alt=""></span>`;
export const cat = (n, w, y, x = 50) => `<img class="who" src="${poseOf(n)}" alt="" style="--w:${w};--y:${y};--x:${x}%">`;
export const cheer = (up = 52) => worn() === 'none' ? still(poseOf('party'), '1000/1093', 'min(132cqw,66cqh)', 'calc(50cqw - var(--w)*.447)', 'calc(var(--slab) - var(--w)*.09)') : `<span class="cat" style="--w:100%;--a:auto;--l:0;--b:0;height:100%"><span class="pep" style="--w:min(205cqw,104cqh);--b:calc(var(--slab) + ${up}px - min(205cqw,104cqh)*.5)"><img src="${fitOf()}" alt=""></span></span>`;
export const HIGH = 'calc(var(--slab) + min(118cqw,60cqh))';

/** The poster after a board, a rush or a new outfit: one big word or number, Pepper, and what to do next. */
export function end({ ink, big, art, numb, word, note, go, main = 'Play', tabs = [], extra = '', back }) {
  closeSheet(); trip++; const s = $('#end'), acts = [[main, go, 'go'], ...tabs]; s.style.setProperty('--ink', INK(ink)); s.style.setProperty('--an', acts.length); s.className = 'scr slam has'; backs.end = back;
  s.innerHTML = `<div class="in"><button class="poster" style="--numb:${numb}"><span class="fit"><span>${big}</span></span>${art}</button>${extra}</div><div class="slab"><b role="heading" aria-level="1" tabindex="-1">${word}</b><i>${note}</i></div>${buttons(acts)}`;
  const p = s.querySelector('.poster'); p.setAttribute('aria-label', `${big} ${s.querySelector('.slab').innerText}. ${main}`); let own = false; s.onpointerdown = () => { own = true; }; // the finger that won by holding still has to lift: that is not a tap here
  const mine = f => e => { if (own || !e.detail) f(e.currentTarget); }; p.onclick = mine(go); [...s.lastElementChild.children].forEach((e, i) => { e.onclick = mine(acts[i][1]); });
  if (cur === s) refit(s); else show('end'); roomy(s); s.querySelector('.slab b').focus({ preventScroll: true }); return s;
}
/** Text, and a picture when there is one ({ blob, name }). */
export async function share(t, { blob, name = 'pepperdoku.png' } = {}) {
  try {
    if (D.native?.app) return await D.native.share({ text: t, blob, name });
    const f = blob && new File([blob], name, { type: blob.type }), files = f && navigator.canShare?.({ files: [f] }) ? { files: [f] } : {};
    if (navigator.share) await navigator.share({ text: t, ...files }); else { await navigator.clipboard.writeText(t); toast('Copied.'); }
  } catch (e) { if (e?.name !== 'AbortError') toast(t, 6000); }
}

/* ---------- home: home.js fills these in ---------- */
export const pager = $('#pager');
const plugs = {}; export const plug = o => Object.assign(plugs, o);
/** The posters; with a number, that one: 0 level, 1 daily, 2 rush, 3 cards, 4 outfits, 5 friends. */
export const home = i => { closeSheet(); trip++; plugs.home?.(i); };
/** Posters with today's facts. */
export const posters = () => plugs.posters?.();
/** After Pepper changes clothes: her head on the board and the calendar, the ink of the first poster. */
export const dress = () => { app.style.setProperty('--hd', `url("${new URL(headOf(), document.baseURI).href}")`); plugs.dress?.(); };

/* ---------- sheets ---------- */
let from = null, held = false; const opened = []; /** fn() when a sheet comes up over a screen. */
export const onSheet = fn => { opened.push(fn); };
/** Rows from the bottom edge. wire maps each data-a to what it does; it gets the button. */
export function sheet(html, wire = {}, { ink, shut: leave } = {}) {
  const s = $('#sheet'), p = $('#panel'), was = s.hidden; if (was) { from = document.activeElement; if (cur.id === 'play') { held = true; D.E?.pause(); } }
  s.style.setProperty('--ink', ink ? INK(ink) : cur.id === 'play' ? getComputedStyle(cur).getPropertyValue('--ink') : 'rgba(15,13,14,.55)'); p.innerHTML = html; $('#sheet .out').innerHTML = ''; s.left = leave; hush(200);
  const hd = p.querySelector('h2') || p.querySelector('.row'); hd.id = 'sheetT'; if (hd.tagName === 'H2') hd.tabIndex = -1; s.hidden = false; cur.inert = true; p.scrollTop = 0;
  p.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { feel('light', 1); wire[b.dataset.a]?.(b); }; }); p.querySelectorAll('.fit').forEach(e => fit(e)); hd.focus({ preventScroll: true });
  if (was) p.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.3,.7,.1,1)' });
  if (was) opened.forEach(f => f());
  return p;
}
export function closeSheet() { const s = $('#sheet'); if (s.hidden) return; hush(200); s.hidden = true; s.left = null; cur.inert = false; if (held) { held = false; D.E?.resume(); } if (from?.isConnected) from.focus({ preventScroll: true }); from = null; }
const shut = () => { const f = $('#sheet').left; closeSheet(); f?.(); }; // by Escape, back or a tap outside: a sheet that asks something can hear it
$('#sheet .out').onclick = shut;
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (goBack()) e.preventDefault(); return; }
  if (e.key !== 'Tab' || $('#sheet').hidden) return; const all = [...$('#panel').querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(b => !b.disabled), a = document.activeElement; if (!all.length) return; // the focus stays in the sheet
  if (e.shiftKey ? a === all[0] || !all.includes(a) : a === all.at(-1)) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); }
});
export const row = (a, t, note = '', cls = '') => `<button class="row ${cls}" data-a="${a}"><span>${t}</span>${note ? `<small>${note}</small>` : ''}</button>`;
/** A switch in a sheet; `on` when it isn't a setting of the save. */
export const sw = (a, t, on = D.E?.S.set[a]) => `<button class="row sm" role="switch" aria-checked="${!!on}" data-a="${a}"><span>${t}</span><span class="sw"></span></button>`;

/* ---------- the window: turned, resized, the keyboard, text of another size ---------- */
let rt = 0; const again = []; /** fn() after the window changed size, before the next frame. */
export const onResize = fn => { again.push(fn); };
addEventListener('resize', () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(() => { text(); refit(cur); roomy(cur); $('#panel').querySelectorAll('.fit').forEach(e => fit(e)); again.forEach(f => f()); }); });
