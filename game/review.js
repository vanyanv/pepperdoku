// The page where the leaderboard is looked after: scores that wait for a look, and every player on it.
// Only shown to the account the server allows, and the server checks that again on every request.
const WHY = { fast: 'Played faster than people can', even: 'Every move at the same pace', unseen: 'The moves came in all at once', ahead: 'Far ahead of everyone else', hidden: 'You took this off' };
// What copied answers look like. Only a reason to look: good players can show one of these too.
const SIGN = { order: s => `Peppers found line by line, like reading a list, on ${s.c} of ${s.of} boards`, burst: s => `A long wait and then every Pepper at once, on ${s.c} of ${s.of} boards`, left: s => `Left the game with a board open, came back and solved it at once, on ${s.c} of ${s.of} boards`, flat: s => `Hard boards take no longer than easy ones, over ${s.of} boards` };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const num = n => (n || 0).toLocaleString('en-US'), many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;

export function createReview({ $, audio, toast, clock, board, why }) {
  let busy = false, seen; // seen: when the server made this list. Reports that came in later stay open
  function button(text, id, act, day, twice) { // the ones that take something away ask once more
    const b = el('button', text, act === 'ok' ? 'btn go' : 'btn alt'); let sure = !twice;
    b.onclick = async () => {
      if (busy) return; audio.play('button'); if (!sure) { sure = true; b.textContent = 'Tap again to do it'; return; } busy = true;
      try { draw(await board({ do: 'judge', id, act, seen, ...(day && { day }) })); } catch (e) { toast(why(e), 4000); } busy = false;
    }; return b;
  }
  function card(name, odd, facts, buttons, signs = []) { const li = el('li'), row = el('div', null, 'acts'); if (odd) li.className = odd === 'hidden' ? 'off' : 'odd'; li.append(el('b', name || 'No nickname')); if (odd) li.append(el('em', WHY[odd] || odd)); li.append(...signs.map(s => el('em', SIGN[s.why]?.(s) || s.why)), el('p', facts)); row.append(...buttons); li.append(row); return li; }
  const player = p => card(p.name, p.odd, `${many(p.points, 'point')}, ${many(p.levels, 'level')}${p.today ? `, ${num(p.today)} in the last day` : ''}.${p.typical ? ` Usually ${clock(p.typical)} a level, boards up to ${p.size} by ${p.size}.` : ''}${p.signs?.length || p.read == null ? '' : p.more ? ` Too early to say how they play: ${many(p.more, 'more board')} to go.` : ` No signs of copied answers in ${many(p.read, 'board')}.`}`,
    [...(p.odd || p.signs?.length ? [button(p.odd === 'hidden' ? 'Put back' : 'Looks fine', p.id, 'ok')] : []), ...(p.odd !== 'hidden' ? [button('Take off the board', p.id, 'hide', null, true)] : []), ...(p.name ? [button('Remove nickname', p.id, 'name', null, true)] : [])], p.signs);
  const time = t => { const slips = t.misses + t.hints + t.finds; return card(t.name, t.odd, `Daily of ${new Date(t.day + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${clock(t.ms)}, ${slips ? `${num(slips)} slips or hints` : 'no slips'}.`, [button(t.odd === 'hidden' ? 'Put back' : 'Looks fine', t.id, 'ok', t.day), ...(t.odd !== 'hidden' ? [button('Take off the board', t.id, 'hide', t.day, true)] : [])]); };
  const told = r => card(r.name, null, `Reported by ${many(r.total, 'player')}: ${[r.names && `${num(r.names)} for the nickname`, r.others && `${num(r.others)} for something else`].filter(Boolean).join(', ')}.${r.was?.length ? ` It was about ${r.was.map(n => `“${n}”`).join(', ')}.` : ''}${r.odd === 'hidden' ? ' Already off the board.' : ''}`,
    [button('Nothing wrong', r.id, 'seen'), ...(r.name ? [button('Remove nickname', r.id, 'name', null, true)] : []), ...(r.odd !== 'hidden' ? [button('Take off the board', r.id, 'hide', null, true)] : [])]);
  function draw({ players, times, reports = [], at }) {
    seen = at;
    const wait = [...times.filter(t => t.odd !== 'hidden').map(time), ...players.filter(p => p.odd && p.odd !== 'hidden').map(player)], off = [...times.filter(t => t.odd === 'hidden').map(time), ...players.filter(p => p.odd === 'hidden').map(player)], look = players.filter(p => !p.odd && p.signs?.length).map(player), on = players.filter(p => !p.odd && !p.signs?.length).map(player);
    const part = (title, list, none) => { const s = el('section', null, 'paper'), ol = el('ol', null, 'looks'); s.append(el('h3', list.length ? `${title} (${num(list.length)})` : title)); if (list.length) { ol.append(...list); s.append(ol); } else s.append(el('p', none)); return s; };
    $('looks').replaceChildren(...(reports.length ? [part('Reported by players', reports.map(told))] : []), part('Waiting for a look', wait, 'Nothing is waiting. Pepper holds back scores that look scripted and shows them here.'), ...(look.length ? [part('Maybe copied answers', look)] : []), part('On the leaderboard, newest first', on, 'Nobody yet.'), ...(off.length ? [part('Taken off', off)] : []));
  }
  return async () => { $('looks').replaceChildren(el('p', 'Fetching the list…')); try { draw(await board({ do: 'review' })); } catch (e) { $('looks').replaceChildren(el('p', why(e))); } };
}
