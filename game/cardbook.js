// Pepper cards on the page: the treat jar, chests, the card book, the big card you can tilt, and other players' books.
// cards.js decides what is in a chest; this file only shows it.
import { CARDS, EDITIONS, LEGEND_BY, MAKE, ODDS, PRICE, RARITY, SHINY, SHINY_BY, bookOf, earned, favourite, hasSeeds, makeStep, newSeed, onSale, seedFor, setOf, take } from './cards.js';

const PRINT = '<ellipse cy="9" rx="14" ry="11"/><ellipse cx="-17" cy="-5" rx="5.5" ry="7.5"/><ellipse cx="-6.5" cy="-15" rx="5.5" ry="8"/><ellipse cx="6.5" cy="-15" rx="5.5" ry="8"/><ellipse cx="17" cy="-5" rx="5.5" ry="7.5"/>';
const pawSvg = '<svg viewBox="-26 -26 52 50" aria-hidden="true">' + PRINT + '</svg>';
const back = r => `<div class="rear${r ? ' tell' + r : ''}"></div>`;
const plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const kind = (c, shiny) => shiny ? `Shiny ${RARITY[c.r].toLowerCase()}` : RARITY[c.r];

/** One card. The scene and the foil stand still behind Pepper; only she is ever a moving picture. */
const face = (c, shiny, extra = '') => `<div class="face r${c.r}${shiny ? ' shiny' : ''}" role="img" aria-label="${kind(c, shiny)} card: ${c.name}"><div class="art"><img class="bg" src="cards/${c.id}.webp" alt="" draggable="false">${c.r || shiny ? '<i class="foil"></i>' : ''}${c.r > 1 || shiny ? '<i class="stars2"></i>' : ''}${/title|sleep/.test(c.pose) ? '<i class="glow" style="bottom:' + (c.b - 4) + '%"></i>' : ''}<img class="pep" src="art/${c.pose}.webp" alt="" draggable="false" style="left:${c.x}%;width:${c.w}%;bottom:${c.b}%${c.flip ? ';transform:scaleX(-1)' : ''}"></div><div class="cap"><b>${c.name}</b><span class="paws2">${pawSvg.repeat(c.r + 1)}</span><small>${c.n} of ${setOf(c.ed).length}</small></div>${extra}<i class="glare"></i></div>`;

export function createCards(g) {
  const { $, audio, toast, saveNow, pose, calm, tap, buzz, ask } = g, S = () => g.state;
  const worth = () => { const s = S(); return earned({ stars: s.stars, daily: s.daily, late: s.late, won: s.endless.won, rushed: s.rushed }); };
  let memo = null, memoOf = null;
  const book = () => { const C = S().cards, k = `${C.seed} ${C.from} ${C.keys} ${C.log}`; if (memoOf !== k) { memo = bookOf(S().cards); memoOf = k; } return memo; };
  const jar = () => { const b = book(); return Math.max(0, worth() + b.back - b.spent); };
  const has = (b, c) => b.own[c.id] || b.shiny[c.id], found = (b, ed) => setOf(ed).filter(c => has(b, c)).length;
  const sale = () => onSale(g.dayKey()), name = ed => EDITIONS.find(e => e.id === ed).name;
  function step(s) { // written down before anything is shown, so closing the game half way loses nothing
    const C = S().cards, had = { ...C }; C.seed ||= newSeed(); const b = bookOf(C), r = take(b, C, s); if (!r) return null; C.log += s; const kept = saveNow(); if (S().cards !== C) return null; if (!kept) { Object.assign(C, had); toast('This browser is not saving right now, so the treats stay in your jar.', 5000); return null; } memoOf = null; g.changed(); return r; // saving can find that another tab has moved on
  }

  /* ---------- the card book ---------- */
  const pc = v => Math.round(v * 100) + '%';
  $('odds').textContent = `Each card is ${RARITY.map((r, i) => `${pc(ODDS[i])} ${r.toLowerCase()}`).join(', ').replace(/, (?=[^,]*$)/, ' or ')}, and ${pc(SHINY)} of them are shiny. Your first chest has a rare one or better. At least every ${SHINY_BY}th chest has a shiny one, and every ${LEGEND_BY}th a legendary.`;
  let tab = '', guest = null; // guest: another player's book, or null for your own
  const shown = () => guest || book();
  function label() { const n = jar(); $('tCards').textContent = n >= PRICE ? 'Chest ready' : plural(n, 'treat'); $('bCards').classList.toggle('ready', n >= PRICE); if (g.screen === 'cards' && !guest) draw(); }
  function open() { guest = null; tab = sale(); g.show('cards'); draw(); $('cardsIn').parentNode.scrollTop = 0; warm(); }
  let warmed = false; // scenes are fetched once, one after another, so the next chest also opens without a connection
  async function warm() { film(); if (warmed) return; warmed = true; let missed = false; for (const c of CARDS) { try { const r = await fetch(`cards/${c.id}.webp`); if (r.ok) await r.blob(); else missed = true; } catch { missed = true; break; } } if (missed) warmed = false; }
  function draw() {
    const b = shown(), n = guest ? 0 : jar(), ed = sale(), left = PRICE - n; if (!guest) $('jarN').textContent = n.toLocaleString('en-US');
    $('cardsH').textContent = guest ? guest.name : 'Pepper cards'; $('jar').hidden = $('shop').hidden = !!guest; $('jar').setAttribute('aria-label', `${plural(n, 'treat')} in your jar`);
    const f = guest && favourite(guest.fav, guest); $('star1').hidden = !guest; if (guest) $('star1').innerHTML = `${f ? `<div class="pcard" data-id="${f}">${face(CARDS.find(c => c.id === f.replace('*', '')), f.endsWith('*'))}</div>` : ''}<p><b>${plural(CARDS.filter(c => has(b, c)).length, 'card')} of ${CARDS.length}</b>${Object.keys(b.shiny).length} shiny</p>`;
    $('shopT').textContent = `${ed === 'c' ? 'A Classic chest' : `A ${name(ed)} chest`} holds 3 cards${ed === 'c' ? '' : `, one of them ${name(ed)}`}.${left > 0 ? ` ${plural(left, 'more treat')} to go. Treats you have left after a level go in your jar.` : ''}`;
    $('shopE').textContent = ed === 'c' ? '' : 'Here until January 6'; $('shopGo').innerHTML = `Open for ${PRICE} <i class="treat"></i>`; $('shopGo').disabled = left > 0; $('shop').classList.toggle('ready', left <= 0); $('shopBar').style.transform = `scaleX(${Math.min(1, n / PRICE)})`;
    $('setTabs').innerHTML = EDITIONS.map(e => `<button data-v="${e.id}" aria-pressed="${e.id === tab}">${e.name} ${found(b, e.id)}/${setOf(e.id).length}</button>`).join('');
    const fav = guest ? '' : S().cards.fav;
    $('deck').innerHTML = setOf(tab).map(c => { const sh = !!b.shiny[c.id], k = (b.own[c.id] || 0) + (b.shiny[c.id] || 0); return has(b, c) ? `<button data-id="${c.id}"><div class="pcard">${face(c, sh).replaceAll('<img ', '<img loading="lazy" decoding="async" ')}</div>${c.name}${k > 1 ? `<span class="times">×${k}</span>` : ''}${fav.replace('*', '') === c.id ? '<span class="times fav" aria-label="Your favorite">♥</span>' : ''}</button>` : `<button class="miss" data-id="${c.id}" aria-label="${RARITY[c.r]} card ${c.n}, not found yet"><div class="pcard"><div class="hole">${c.n}<span class="paws2">${pawSvg.repeat(c.r + 1)}</span></div></div>${RARITY[c.r]}</button>`; }).join('');
  }
  $('setTabs').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) { audio.play('tap'); tab = v; draw(); } };
  $('deck').onclick = $('star1').onclick = e => { const id = e.target.closest('[data-id]')?.dataset.id; if (!id) return; audio.play('button'); const c = CARDS.find(c => c.id === id.replace('*', '')); look(c, !!shown().shiny[c.id]); };

  /* ---------- one card, big: it tilts under a finger, and sways by itself until then ---------- */
  let at = null;
  function big(box, c, shiny) {
    box.innerHTML = `<div class="pcard big">${face(c, shiny)}</div>`; const card = box.firstChild; pose(card.querySelector('.pep'), c.pose); if (c.r || shiny) watch(card); return card;
  }
  // Foil that costs frames is swapped for a plainer one, for as long as the game is open.
  function watch(card) {
    const root = document.documentElement; if (calm.matches || root.classList.contains('lite')) return; if (g.slow) return root.classList.add('lite'); let from = 0, n = 0;
    setTimeout(() => requestAnimationFrame(function tick(t) { if (!card.isConnected || document.hidden) return; from ||= t; if (++n < 50) return requestAnimationFrame(tick); if ((t - from) / (n - 1) > 19) root.classList.add('lite'); }), 700);
  }
  function tilt(box) {
    let x = 0, y = 0, tiltRaf = 0; const paint = () => { tiltRaf = 0; const c = box.querySelector('.big'); if (!c) return; for (const [k, v] of [['--ry', x * 17 + 'deg'], ['--rx', y * -13 + 'deg'], ['--fx', x * 11 + '%'], ['--fy', y * 9 + '%'], ['--gx', x * -26 + '%'], ['--gy', y * -22 + '%']]) c.style.setProperty(k, v); };
    const move = e => { const c = box.querySelector('.big'); if (!c || calm.matches) return; const r = box.getBoundingClientRect(); x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); y = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)); c.classList.add('held'); tiltRaf ||= requestAnimationFrame(paint); };
    const drop = () => { const c = box.querySelector('.big'); if (!c?.classList.contains('held')) return; c.classList.remove('held'); x = y = 0; tiltRaf ||= requestAnimationFrame(paint); };
    box.addEventListener('pointerdown', move); box.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(k, e => { if (k !== 'pointerup' || e.pointerType !== 'mouse') drop(); }); // a mouse goes on tilting it until it leaves
  }
  function look(c, shiny) {
    const b = shown(), n = jar(), have = shiny ? b.shiny[c.id] : b.own[c.id], both = b.own[c.id] && b.shiny[c.id], buy = !guest && !has(b, c), can = c.ed === 'c' || c.ed === sale(); at = { c, shiny };
    if (has(b, c)) big($('lookC'), c, shiny); else $('lookC').innerHTML = `<div class="pcard big">${back()}</div>`;
    const id = c.id + (shiny ? '*' : ''), fav = S().cards.fav === id;
    $('lookT').textContent = has(b, c) ? `${kind(c, shiny)}, ${guest ? `found by ${guest.name}` : have === 1 ? 'found once' : `found ${have} times`}` : guest ? `${guest.name} hasn’t found this one yet` : `${RARITY[c.r]}, not found yet. ${can ? n >= MAKE[c.r] ? '' : `Making it takes ${MAKE[c.r]} treats, and you have ${n}.` : `${name(c.ed)} chests come back next December.`}`;
    $('lookMake').hidden = !(buy && can && n >= MAKE[c.r]); $('lookMake').innerHTML = `Make it for ${MAKE[c.r]} <i class="treat"></i>`; $('lookFav').hidden = $('lookShare').hidden = !!guest || !have; $('lookFav').textContent = fav ? 'Your favorite ♥' : 'Make it my favorite'; $('lookFav').setAttribute('aria-pressed', fav); $('lookOther').hidden = !both; $('lookOther').textContent = shiny ? 'See the regular one' : 'See the shiny one';
    if (!$('dCard').open) ask('dCard'); if (shiny && has(b, c)) audio.play('star', { step: 2 });
  }
  tilt($('lookC'));
  $('dCard').addEventListener('close', () => { $('lookC').innerHTML = ''; }); // a hidden loop costs nothing
  tap('lookOther', () => look(at.c, !at.shiny));
  tap('lookFav', () => { const C = S().cards, id = at.c.id + (at.shiny ? '*' : ''); C.fav = C.fav === id ? '' : id; C.at = Date.now(); saveNow(); g.changed(); look(at.c, at.shiny); draw(); });
  $('lookMake').onclick = () => { if (jar() < MAKE[at.c.r] || !step(makeStep(at.c))) return; cheer(at.c.r, false); label(); look(at.c, false); $('lookC').firstChild.classList.add('pop'); };
  $('lookShare').onclick = async () => { audio.play('button'); const b = $('lookShare'); b.disabled = true; try { await share(at.c, at.shiny); } catch (e) { if (e?.name !== 'AbortError') toast('The picture did not work out. Try again.'); } b.disabled = false; };

  /* ---------- a card as a picture ---------- */
  const load = src => new Promise((res, no) => { const i = new Image(); i.onload = () => res(i); i.onerror = no; i.src = src; });
  const FRAME = [['#fff6e0', '#f1dcb8'], ['#cfeaf8', '#7fb6dc', '#e9f7ff', '#8fc3e6'], ['#fff0b0', '#f0ae2b', '#fff6cf', '#e29a1c']], RAINBOW = ['#ff9fc6', '#ffe98a', '#a8f0c6', '#9fd4ff', '#d3b3ff', '#ff9fc6'];
  async function paint(c, shiny) {
    const W = 1000, H = 1400, f = document.createElement('canvas'); f.width = W; f.height = H; const x = f.getContext('2d'), fill = (cols, x0, y0, x1, y1) => { const q = x.createLinearGradient(x0, y0, x1, y1); cols.forEach((k, i) => q.addColorStop(i / (cols.length - 1), k)); return q; };
    const [bg, pep] = await Promise.all([load(`cards/${c.id}.webp`), load(`art/${c.pose}.webp`)]); await document.fonts?.ready;
    x.fillStyle = fill(shiny ? RAINBOW : FRAME[c.r], 0, 0, W, H); x.beginPath(); x.roundRect(0, 0, W, H, 66); x.fill();
    const A = { x: 45, y: 45, w: 910, h: 1213 }, sh = A.h, sy = A.y; x.save(); x.beginPath(); x.roundRect(A.x, A.y, A.w, A.h, 40); x.clip(); x.drawImage(bg, A.x, sy, A.w, sh);
    if (c.r || shiny) { x.globalCompositeOperation = 'soft-light'; x.globalAlpha = shiny ? .95 : .6; const cols = shiny ? [...RAINBOW, ...RAINBOW, ...RAINBOW] : c.r > 1 ? ['#ffe27a', '#fff', '#f7b32f', '#fff', '#ffe27a', '#fff'] : ['#bfe6ff', '#fff', '#7fcbed', '#fff', '#bfe6ff']; x.fillStyle = fill(cols, A.x, A.y, A.x + A.w, A.y + A.h); x.fillRect(A.x, A.y, A.w, A.h); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
    if (c.r > 1 || shiny) { x.fillStyle = 'rgba(255,255,255,.95)'; for (let i = 0; i < 26; i++) { const a = (i * 397 % 97) / 97, b = (i * 211 % 89) / 89, r = 7 + i * 13 % 17; x.beginPath(); for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4, d = k % 2 ? r * .28 : r; x.lineTo(A.x + a * A.w + Math.cos(q) * d, A.y + b * A.h * .72 + Math.sin(q) * d); } x.fill(); } }
    if (/title|sleep/.test(c.pose)) { const gy = sy + sh * (1 - (c.b + 14) / 100), q = x.createRadialGradient(W / 2, gy, 20, W / 2, gy, 430); q.addColorStop(0, 'rgba(255,244,190,.75)'); q.addColorStop(1, 'rgba(255,244,190,0)'); x.fillStyle = q; x.fillRect(A.x, A.y, A.w, A.h); }
    const w = A.w * c.w / 100, h = w * pep.naturalHeight / pep.naturalWidth, px = A.x + A.w * c.x / 100, py = sy + sh * (1 - c.b / 100) - h; x.save(); if (c.flip) { x.translate(px * 2 + w, 0); x.scale(-1, 1); } x.drawImage(pep, px, py, w, h); x.restore(); x.restore();
    x.fillStyle = '#24121f'; x.textBaseline = 'middle'; x.font = '64px "Bagel Fat One",sans-serif'; x.fillText(c.name, 62, 1304, 876); x.font = '700 38px Gabarito,sans-serif'; x.fillText(`${kind(c, shiny)}, ${name(c.ed)} ${c.n} of ${setOf(c.ed).length}`, 64, 1360); x.textAlign = 'right'; x.fillText('PepperDoku', 936, 1360); return f;
  }
  async function share(c, shiny) {
    const f = await paint(c, shiny), blob = await new Promise(r => f.toBlob(r, 'image/png')); if (!blob) throw new Error('no picture'); const file = new File([blob], `pepper-${c.id}${shiny ? '-shiny' : ''}.png`, { type: 'image/png' });
    const text = `I found ${shiny ? 'a shiny ' : ''}“${c.name}” in PepperDoku`; if (g.native?.app) return g.native.share({ text, blob, name: file.name });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], text });
    const a = document.createElement('a'); if (!('download' in a)) throw new Error('no downloads'); const u = URL.createObjectURL(blob); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); toast('Your picture is on its way to your downloads.');
  }

  /* ---------- opening a chest ---------- */
  let prize = null, hand = [], k = 0, stage = '', knocks = 0, wait = 0; const after = (ms, fn) => { clearTimeout(wait); wait = setTimeout(fn, calm.matches ? Math.min(ms, 60) : ms); };
  const COLS = [['#fff6e0', '#f1dcb8'], ['#7fcbed', '#fff', '#bfe6ff'], ['#f7b32f', '#fff6e0', '#ffe27a']], SHINE = ['#ff9fc6', '#ffe98a', '#a8f0c6', '#9fd4ff', '#d3b3ff', '#fff'];
  function burst(n, cols) {
    if (calm.matches) return; const box = $('pop1'); n = g.slow ? n / 2 | 0 : n;
    for (let i = 0; i < n; i++) { const b = document.createElement('i'), a = i / n * 6.283 + Math.random() * .4, d = 120 + Math.random() * 190; b.style.background = cols[i % cols.length]; box.append(b); b.animate([{ transform: 'translate(0,0) scale(1.2) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.9) rotate(200deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d + 60}px) scale(.1) rotate(320deg)`, opacity: 0 }], { duration: 800 + Math.random() * 500, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => b.remove(); }
  }
  function cheer(r, shiny) { if ((shiny || r > 1) && !calm.matches) $('flash').animate([{ opacity: .85 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }); burst(shiny ? 46 : 12 + r * 16, shiny ? SHINE : COLS[r]); buzz(shiny || r > 1 ? [20, 40, 20, 40, 60] : r ? [20, 40, 20] : 14); if (shiny) audio.finish(); else if (r > 1) audio.play('win'); else audio.play(r ? 'unlock' : 'star', { step: 1 }); }
  // The painted chest is one short film in three parts: each knock plays the next part, and the last one bursts open.
  // It is fetched whole and played from memory, which also works offline and in Safari. Until it is there, two stills do the job.
  const PARTS = [0, .583, 1.146], END = 2.5, vid = $('chestV'); let reel = null, watching = 0;
  function film() { if (calm.matches) return; reel ??= fetch('chest/open.mp4').then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { vid.src = URL.createObjectURL(new Blob([b], { type: 'video/mp4' })); vid.load(); }).catch(() => { reel = null; }); }
  function roll(n) { // plays part n and stops at its end
    cancelAnimationFrame(watching); if (calm.matches || vid.readyState < 2) return false; const stop = (PARTS[n + 1] || END) - .03;
    if (vid.currentTime < PARTS[n] - .05 || vid.currentTime > PARTS[n] + .1) vid.currentTime = PARTS[n];
    vid.play().then(() => { if (stage === 'chest' || stage === 'busy') vid.classList.add('on'); }, () => { vid.classList.remove('on'); });
    watching = requestAnimationFrame(function look() { if (vid.currentTime >= stop) return vid.pause(); watching = requestAnimationFrame(look); }); return true;
  }
  function still() { cancelAnimationFrame(watching); vid.pause(); vid.classList.remove('on'); if (vid.readyState) vid.currentTime = 0; }
  /** On the website the server decides what is in a chest. The seeds for the next ones are nearly always here already. */
  const filled = () => !g.server() || hasSeeds(S().cards) && !!seedFor(S().cards, book().chests);
  let asking = false;
  async function begin() {
    if (jar() < PRICE || asking) return;
    if (!filled()) { asking = true; const late = setTimeout(() => toast('Pepper is filling your chest…', 2500), 500); await g.fill(); clearTimeout(late); asking = false; if (!filled()) return toast('Pepper needs a connection to fill this chest. Your treats stay in the jar.', 5000); label(); if (g.screen !== 'cards') return; }
    still(); film(); stage = 'chest'; knocks = 0; hand = []; k = 0; $('dChest').dataset.stage = 'chest'; $('chest').className = ''; $('dealt').innerHTML = $('tray').innerHTML = $('pop1').innerHTML = ''; $('chestT').textContent = 'Tap the chest'; $('chestS').textContent = ''; $('chestMore').hidden = $('chestDone').hidden = true; $('chest').hidden = false; $('rays').className = '';
    if (!$('dChest').open) ask('dChest'); $('chest').focus({ preventScroll: true });
  }
  $('chest').onclick = () => {
    if (stage !== 'chest') return; const c = $('chest'); buzz(knocks ? [14, 30, 22] : 12);
    if (++knocks < 3) { roll(knocks - 1); audio.play('tap', { step: knocks * 3 }); c.classList.remove('shake', 'k1', 'k2'); void c.offsetWidth; c.classList.add('shake', 'k' + knocks); $('chestT').textContent = knocks > 1 ? 'Once more!' : 'It moved!'; return; }
    const r = jar() >= PRICE && step(sale()); if (!r) return $('dChest').close(); hand = r.got; label(); stage = 'busy'; for (const h of hand) for (const s of [`cards/${h.card.id}.webp`, `art/${h.card.pose}.webp`]) new Image().src = s;
    roll(2); c.classList.remove('shake', 'k1', 'k2'); c.classList.add('open'); audio.play('ripple'); audio.play('zoom'); buzz([30, 30, 60]); if (!vid.src) burst(24, ['#ffd84f', '#fff6cf', '#f7b32f', '#fff']); $('chestT').textContent = ''; after(420, fan);
  };
  /** The three cards fly out of the light, face down, and wait a moment: a rare one already glows. */
  function fan() {
    const box = $('pop1'), c = $('chest').getBoundingClientRect(), o = box.getBoundingClientRect(), W = innerWidth, w = Math.min(W * .27, 128, innerHeight * .2), x0 = c.left + c.width / 2 - o.left, y0 = c.top + c.height * .42 - o.top, y1 = Math.max(w * .8 + 16, c.top - w * .5) - o.top; if (calm.matches) return gather();
    hand.forEach((h, i) => { const d = document.createElement('div'), at = i - 1; d.className = 'pcard out'; d.style.width = w + 'px'; d.innerHTML = back(h.shiny ? 3 : h.card.r); box.append(d);
      const go = (x, y, r, z) => `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg) scale(${z})`, up = go(x0 + at * (w + 8), y1 + Math.abs(at) * 14, at * 9, 1);
      d.animate([{ transform: go(x0, y0, at * -30, .12), opacity: 0 }, { transform: go(x0 + at * w * .35, (y0 + y1) / 2, at * -50, .55), opacity: 1, offset: .3 }, { transform: go(x0 + at * (w + 14), y1 - 22, at * 14, 1.1), offset: .72 }, { transform: up }], { duration: 640, delay: i * 130, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
      d.animate([{ transform: up }, { transform: go(0, 0, at * 3, 1.5), opacity: 1, offset: .8 }, { transform: go(0, 0, 0, 1.6), opacity: 0 }], { duration: 300, delay: 1250, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => stage === 'busy' && audio.play('tap', { step: 4 + i * 4 }), i * 130 + 160); });
    after(1490, gather);
  }
  function gather() { $('chest').hidden = true; still(); deal(); setTimeout(() => $('pop1').querySelectorAll('.out').forEach(e => e.remove()), 90); }
  function deal() { // face down first: the back already glows in the card's own colour
    const h = hand[k]; stage = 'down'; $('dChest').dataset.stage = 'deal'; $('rays').className = ''; $('dealt').innerHTML = `<button class="flip left${2 - k}" aria-label="Turn over card ${k + 1} of 3"><div class="pcard">${back(h.shiny ? 3 : h.card.r)}</div></button>`; $('chestT').textContent = h.shiny ? 'This one is glowing' : h.card.r > 1 ? 'Oh. Oh!' : k ? 'And the next' : 'Turn it over'; $('chestS').textContent = `${k + 1} of 3`; $('dealt').firstChild.focus({ preventScroll: true });
  }
  $('dealt').onclick = () => {
    const h = hand[k], f = $('dealt').firstChild; if (!f) return;
    if (stage === 'down') {
      stage = 'busy'; const { card: c, shiny } = h, slow = shiny || c.r > 1; f.classList.add(slow ? 'tease' : 'edge'); if (slow) audio.play('ball', { yes: true });
      after(slow ? 620 : 170, () => { const b = big(f, c, shiny); b.classList.add('pop'); f.classList.remove('edge', 'tease'); $('rays').className = shiny ? 'on rainbow' : c.r ? `on r${c.r}` : ''; cheer(c.r, shiny); f.setAttribute('aria-label', k < 2 ? 'Next card' : 'See all three');
        $('chestT').textContent = c.name; $('chestS').innerHTML = `<b class="tag r${c.r}${shiny ? ' shiny' : ''}">${kind(c, shiny)}</b> ${h.fresh ? '<b class="tag new">New</b>' : `You have it, so ${plural(h.back, 'treat')} back`}`; g.say(`${kind(c, shiny)} card: ${c.name}. ${h.fresh ? 'New.' : `A double, ${plural(h.back, 'treat')} back.`}`); after(260, () => { stage = 'up'; }); });
    } else if (stage === 'up') { audio.play('tap', { step: k * 3 }); if (++k < 3) deal(); else sum(); }
  };
  const worthOf = h => h.card.r + (h.shiny ? 3 : 0);
  function sum() {
    for (const h of hand) if (h.fresh && worthOf(h) > (prize ? worthOf(prize) : 0)) prize = h; // the best new one of this sitting, for Pepper's question afterwards
    stage = 'sum'; $('dChest').dataset.stage = 'sum'; $('rays').className = ''; $('dealt').innerHTML = ''; const n = jar(), fresh = hand.filter(h => h.fresh).length, b = hand.reduce((s, h) => s + h.back, 0);
    $('tray').innerHTML = hand.map((h, i) => `<div style="--i:${i}"><div class="pcard">${face(h.card, h.shiny)}</div>${h.fresh ? '<b class="tag new">New</b>' : `<b class="tag">+${h.back} <i class="treat"></i></b>`}</div>`).join('');
    $('chestT').textContent = fresh === 3 ? 'Three new cards!' : fresh ? plural(fresh, 'new card') : 'All doubles'; $('chestS').textContent = `${b ? `${plural(b, 'treat')} came back. ` : ''}${plural(n, 'treat')} in your jar.`; $('chestMore').hidden = n < PRICE; $('chestMore').innerHTML = `Open another for ${PRICE} <i class="treat"></i>`; $('chestDone').hidden = false; $(n < PRICE ? 'chestDone' : 'chestMore').focus({ preventScroll: true });
  }
  for (const [ev, on] of [['keydown', true], ['pointerdown', false]]) addEventListener(ev, () => document.documentElement.classList.toggle('keys', on), true); // only a keyboard needs to see what is in focus here
  tap('shopGo', begin); tap('chestMore', begin); tap('chestDone', () => $('dChest').close());
  $('dChest').addEventListener('close', () => { clearTimeout(wait); still(); $('dealt').innerHTML = $('tray').innerHTML = $('pop1').innerHTML = ''; stage = ''; if ($('dChest').returnValue === 'ok') return; if (g.screen !== 'cards') open(); else { if (hand.length) tab = hand.at(-1).card.ed; draw(); } const p = prize; prize = null; if (p) g.treasure(p.card.id + (p.shiny ? '*' : '')); });

  /* ---------- somebody else's book ---------- */
  function visit(j) { guest = { ...j, own: j.own || {}, shiny: j.shiny || {} }; tab = EDITIONS.map(e => e.id).sort((a, b) => found(guest, b) - found(guest, a))[0]; g.show('cards'); draw(); $('cardsIn').parentNode.scrollTop = 0; }
  tilt($('dealt')); tap('bCards', open);
  const thumb = fav => { const c = CARDS.find(c => c.id === String(fav).replace('*', '')); if (!c) return null; const d = document.createElement('span'); d.className = 'pcard mini'; d.innerHTML = face(c, String(fav).endsWith('*')); return d; };
  /** The line on the win sheet: what this level brought, and how far the next chest is. */
  function row(b, n) { const j = jar(), full = j >= PRICE; b.hidden = !n && !full; b.classList.toggle('ready', full); b.innerHTML = `<i class="treat"></i><span>${n ? `+${plural(n, 'treat')}` : 'Your jar is full'}</span><span>${full ? 'Open a chest' : `${j} of ${PRICE}`}</span><span class="bar"><i style="transform:scaleX(${Math.min(1, j / PRICE)})"></i></span>`; }
  return { row, label, open, begin, visit, thumb, worth, jar, get guest() { return !!guest; }, ready: () => jar() >= PRICE, count: () => CARDS.filter(c => has(book(), c)).length };
}
