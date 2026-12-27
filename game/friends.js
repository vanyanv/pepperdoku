// Friends: a page to add them and see who they are, and the question when somebody opens a friend's link.
// One asks, by nickname or by opening the other's link, and the other says yes. Nobody gets on a list without it. The server keeps the list; nothing of it is stored here.
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const num = n => (n || 0).toLocaleString('en-US'), LINK = /^#friend=([a-z0-9]{10})$/;

export function createFriends(g) {
  const { $, audio, toast, pose, tap, buzz, board, why, on, person, native, young } = g, show = () => g.show(), S = () => g.state;
  let who = '', list = null, link = '', busy = false, turn = 0, seen = ''; // of the account named by who. turn: goes up with every change, so a list asked for before it is too old. seen: the link being answered
  const fresh = () => { if (who !== S().acct.email) { who = S().acct.email; list = null; link = ''; } };
  function take(j) { const off = S().blocked, asks = j.asks.filter(n => !off.includes(n)); for (const name of j.asks) if (off.includes(name)) board({ do: 'answer', name, yes: false }).catch(() => { }); list = { shy: !!j.shy, friends: j.friends, asks, sent: j.sent }; Object.assign(S().acct, { asks: asks.length, pals: j.friends.length }); show(); }
  async function load() { fresh(); const mine = who, t = turn, j = await board({ do: 'friends' }); if (mine === S().acct.email && on() && t === turn) take(j); }
  /** Somebody this player hides: no friend, and what they ask is turned down. The others hear nothing of it. */
  async function shun(name) { if (!on()) return; const a = S().acct; try { if (a.pals) await board({ do: 'unfriend', name }); if (a.asks) await board({ do: 'answer', name, yes: false }); turn++; await load(); if (g.screen === 'friends') draw(); } catch { } }
  /** What somebody is to this player: 'friend', 'asks', 'sent' or ''. Null while the list isn't here yet. */
  const is = name => { fresh(); return !list ? null : list.friends.some(f => f.name === name) ? 'friend' : list.asks.includes(name) ? 'asks' : list.sent.includes(name) ? 'sent' : ''; };
  /** Sends one change and draws the answer. True when it went through. */
  async function act(body, done) {
    if (busy) return false; busy = true; fresh(); const mine = who; turn++;
    try { const j = await board(body); if (mine !== S().acct.email || !on()) return false; take(j); if (g.screen === 'friends') draw(); done?.(j); return true; } catch (e) { audio.play('wrong'); toast(why(e), 4500); return false; } finally { busy = false; turn++; }
  }
  const met = j => { if (j.now) { audio.play('star', { step: 2 }); buzz([20, 40, 20]); toast(`You and ${j.name} are friends now.`, 4000); } else { audio.play('place', { step: 2, of: 6 }); toast(`Pepper is off to ask ${j.name}.`, 4000); } };
  const ask = name => act({ do: 'ask', name }, met), yes = name => act({ do: 'answer', name, yes: true }, () => met({ name, now: true })), no = name => act({ do: 'answer', name, yes: false }), remove = name => act({ do: 'unfriend', name }, () => toast(`${name} is off your list.`));

  /* ---------- the page ---------- */
  function draw() {
    const { friends, asks, sent } = list || { friends: [], asks: [], sent: [] };
    $('palAsks').hidden = !asks.length; $('palAsksL').replaceChildren(...asks.map(name => { const li = el('li'), y = el('button', 'Yes', 'btn'), n = el('button', 'No thanks', 'link'); y.setAttribute('aria-label', `Be friends with ${name}`); n.setAttribute('aria-label', `No thanks, ${name}`); y.onclick = () => yes(name); n.onclick = () => { audio.play('tap'); no(name); }; li.append(person({ name }), n, y); return li; }));
    $('palH').textContent = friends.length ? `Your friends (${num(friends.length)})` : 'Your friends'; $('palNone').hidden = !!friends.length; $('palNone').textContent = list ? 'Nobody here yet. Send your link to somebody who likes cats.' : 'Fetching your friends…';
    $('palList').replaceChildren(...friends.map(f => { const li = el('li'); li.append(person(f), el('span', f.points ? `${num(f.points)} points` : '')); return li; }));
    $('palSent').hidden = !sent.length; $('palSent').textContent = sent.length ? `Waiting for an answer: ${sent.join(', ')}.` : ''; $('palBoard').hidden = !friends.length; $('palShy').checked = !!list?.shy; $('palShy').disabled = !list;
  }
  async function fetchLink(fresh) { const mine = who, j = await board({ do: 'invite', fresh: !!fresh }); if (mine === S().acct.email) link = new URL('#friend=' + j.code, native.app ? native.home : document.querySelector('link[rel="canonical"]')?.href || location.href.split(/[?#]/)[0]).href; }
  async function open() {
    if (!on() || !S().me.name) return g.join(() => { if (on() && S().me.name) open(); });
    fresh(); g.quit(); g.show('friends'); sureLink = false; newText(); pose($('palCat'), 'wave'); $('palIn').value = ''; $('palShare').disabled = !link; draw();
    if (!link) fetchLink().catch(() => { }).finally(() => { $('palShare').disabled = false; }); // fetched ahead, because phones only share right after a tap
    try { await load(); if (g.screen === 'friends') draw(); } catch (e) { if (g.screen === 'friends') { $('palNone').hidden = !!list?.friends.length; $('palNone').textContent = why(e); } }
  }
  tap('palShare', async () => {
    if (!link) try { await fetchLink(); } catch (e) { return toast(why(e), 4500); } if (!link) return;
    const text = 'Be my friend on PepperDoku, the puzzle where you find Pepper the napping cat!';
    if (native.app) try { return await native.share({ text: `${text} ${link}` }); } catch { }
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { return await navigator.share({ title: 'PepperDoku', text, url: link }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(`${text} ${link}`); toast('Link copied. Paste it to a friend.', 4000); } catch { toast(link, 12000); }
  });
  let sureLink = false; const newText = () => { $('palNew').textContent = sureLink ? 'Tap again, the old link will stop working' : 'Get a new link'; };
  tap('palNew', async () => { if (busy) return; if (!sureLink) { sureLink = true; return newText(); } sureLink = false; newText(); busy = true; try { await fetchLink(true); toast('You have a new link. The old one no longer works.', 4000); } catch (e) { toast(why(e), 4500); } busy = false; });
  $('palShy').onchange = async () => { audio.play('tap'); await act({ do: 'shy', on: $('palShy').checked }); if (g.screen === 'friends') draw(); };
  $('palForm').addEventListener('submit', async e => { e.preventDefault(); const f = $('palIn'), name = f.value.trim(); if (!name) return f.focus(); if (await act({ do: 'ask', name }, met)) { f.value = ''; f.blur(); } });

  /* ---------- on another player's page ---------- */
  let sure = '';
  function badge(name, known) { // null when it isn't another player's page
    const other = name && name !== S().me.name, b = $('stPal'), r = $('stUnpal'), k = on() ? is(name) : ''; b.hidden = !other || k === null || k === 'friend' || young(); r.hidden = !other || k !== 'friend'; if (!other) return;
    const again = () => { if (g.screen === 'stats' && g.guest() === name) badge(name, true); };
    if (on() && !known) load().then(again, () => { }); // they may have answered since
    b.disabled = k === 'sent'; b.textContent = k === 'sent' ? 'Pepper is waiting for their answer' : k === 'asks' ? 'Yes, let’s be friends' : 'Ask to be friends'; r.textContent = sure === name ? 'Tap again to remove them' : 'Remove from my friends';
    b.onclick = () => { audio.play('button'); if (!on() || !S().me.name) return g.join(() => { if (on() && S().me.name) ask(name).then(again); }); (k === 'asks' ? yes : ask)(name).then(again); };
    r.onclick = () => { audio.play('tap'); if (sure !== name) { sure = name; return again(); } sure = ''; remove(name).then(again); };
  }

  /* ---------- somebody opened a friend's link ---------- */
  const code = () => LINK.exec(location.hash)?.[1], used = () => { seen = ''; try { history.replaceState(history.state, '', location.pathname + location.search); } catch { } };
  async function arrive() { // done once the question is answered, one way or the other. The link stays in the address until then, because phones may reload the page while the player looks for the sign-in code
    const c = code(); if (!c) return; if (young()) return used(); seen = c; let j; try { j = await board({ do: 'inviter', code: c }); } catch (e) { if (e.no) used(); toast(why(e), 5000); return; }
    if (j.me) { used(); return toast('That’s your own link. Send it to a friend.', 4500); } if (j.friends) { used(); return toast(`You and ${j.name} are friends already.`, 4000); }
    if (document.querySelector('dialog[open]')) return; const ready = () => on() && S().me.name;
    $('dPalH').textContent = `Be friends with ${j.name}?`; $('dPalP').textContent = `Pepper asks ${j.name} first. After a yes, you two share a leaderboard and see how the other one is doing.`; $('dPalGo').textContent = ready() ? 'Ask to be friends' : 'Sign up and ask'; $('dPalN').hidden = !!ready(); pose($('dPalCat'), 'mail'); $('dPal').returnValue = ''; $('dPal').showModal(); audio.play('unlock');
    const answer = await new Promise(r => $('dPal').addEventListener('close', () => r($('dPal').returnValue), { once: true })); if (answer !== 'yes') return used();
    if (!ready()) await new Promise(r => g.join(r)); if (!ready()) return;
    if (await act({ do: 'befriend', code: c }, met)) { used(); }
  }
  $('dPalGo').onclick = () => { audio.play('button'); $('dPal').close('yes'); };
  tap('bPals', open); tap('palBoard', () => g.leaders());
  addEventListener('hashchange', () => { if (g.api && code()) { g.home(); arrive(); } });
  return { open, badge, shun, tidy: () => S().acct.asks && S().blocked.length ? load().catch(() => { }) : null, linked: () => !!code() && code() !== seen, arrive: () => code() ? arrive().catch(() => { }) : null };
}
