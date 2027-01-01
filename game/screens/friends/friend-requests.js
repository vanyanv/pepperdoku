// Who asks to be friends, adding a friend, and the page where the leaderboard is looked after. The leaderboard itself is in leaderboard.js, a player's page in profile.js.
// Nicknames come from other players: they go through esc() or textContent, always.
import { E } from '../../state/game.js';
import { people } from '../../state/account/account.js';
import * as ui from '../../ui/screens.js';
import { postcard } from '../../parts/share-picture.js';
import { fail, met, press, wears, who } from '../profile/profile.js';
import { frames, join, num, settled, typed, frame, wait, oops } from '../account/sign-in-steps.js';
const { $, VIEW, INK, go, home, sheet, closeSheet, row, toast, feel, each, esc, pep, cat, some, headOf, onShow } = ui;

const here = id => ui.cur.id === id,
  signedIn = () => people.on() && !!E.S.me.name;

export { who };

/* ---------- who asks ---------- */
let working = false,
  drawn = ''; /* drawn: what the page says now */
/** The page anew, once it lies still, and only when it says something else: whoever is about to tap keeps what is under the finger. */
const anew = async () => {
    await settled();
    if (!here('asks') || working) return;
    if (!signedIn() || said(VIEW.asks()) !== drawn) go('asks');
  },
  said = v => v && [v.title, v.note, v.body, ...v.acts.map(a => a[0])].join('|');
E.on('people', () => {
  if (here('asks') && !working) anew();
});
let from = 0,
  rowsOn = 0;
onShow(id => {
  if (id === 'table' || id === 'home') from = 0;
});
const SHY = () => Math.max(64, ui.large(19) * 2.3 + 16),
  fitting = () => {
    const H = ui.area(SHY())[1];
    return Math.max(2, Math.floor(H / Math.max(74, ui.large(62))));
  };
VIEW.asks = () => {
  if (!signedIn()) {
    setTimeout(() =>
      join(
        () => go('asks'),
        () => go('table'),
      ),
    );
    return null;
  }
  const j = people.known(),
    n = j?.asks.length || 0,
    off = people.hiddenNames();
  const act = (b, fn, t) =>
    press(b, async () => {
      working = true;
      try {
        await fn();
      } finally {
        working = false;
      }
      if (here('asks')) go('asks');
      toast(t);
    });
  const all = [
    ...(j?.asks || []).map(
      (name, i) =>
        `<div class="rq${/\S{11}/.test(name) ? ' wide' : ''}" style="--c:${INK(['marigold', 'cobalt', 'pink', 'leaf', 'tomato', 'sky', 'violet'][i % 7])}"><img src="${headOf(wears({ wear: j.wears.get(name) }))}" alt=""><b>${esc(name)}</b><button data-y="${esc(name)}" aria-label="Yes to ${esc(name)}">Yes</button><button data-x="${esc(name)}" aria-label="No thanks, ${esc(name)}">No</button></div>`,
    ),
    ...(j?.sent || []).map(
      name =>
        `<div class="rq off" style="--c:var(--paper)"><b>${esc(name)}</b><small>You asked. Waiting for an answer</small></div>`,
    ),
    ...(off.length
      ? [
          `<button class="rq off" style="--c:var(--paper)" data-off><b>Hidden players</b><small>${num(off.length)}</small></button>`,
        ]
      : []),
  ];
  const per = (rowsOn = fitting()),
    pages = Math.max(1, Math.ceil(all.length / per)),
    page = Math.min(pages - 1, (from / per) | 0),
    to = p => {
      from = p * per;
      go('asks');
    };
  const v = {
    ink: 'leaf',
    cls: 'sign snug',
    title: !j ? 'One moment…' : n ? `${num(n)} asking` : 'All answered',
    note: `${n ? 'Say yes, and you’re friends.' : 'Nobody is waiting for you.'}${ui.pageOf(page, pages)}`,
    back: () => go('table'),
    body: `<div class="page"><div class="pg rqs" style="--c:var(--leaf);--r:${per}">${n ? '' : `<div class="hero"><span class="fit"><span>${j ? 'All done' : 'Hm…'}</span></span>${pep()}</div>`}${all.slice(page * per, (page + 1) * per).join('')}</div>
      <button class="line" role="switch" aria-checked="${!!j?.shy}" data-shy ${j ? '' : 'aria-disabled="true"'}><span>Only people with my link can ask</span><span class="sw"></span></button></div>`,
    acts: ui.arrows(page, pages, to, ['Add a friend', invite, 'go']),
    wire: s => {
      drawn = said(v);
      each(s, '[data-y]', e => act(e, () => people.answer(e.dataset.y, true), `${e.dataset.y} is your friend now.`));
      each(s, '[data-x]', e => act(e, () => people.answer(e.dataset.x, false), 'Done. They won’t be told.'));
      each(s, '[data-off]', () => go('hidden'));
      ui.leaf(s, page, pages, to);
      each(s, '[data-shy]', e =>
        press(e, async () => {
          const v = e.getAttribute('aria-checked') !== 'true';
          e.setAttribute('aria-checked', v);
          working = true;
          try {
            await people.setShy(v);
          } catch (x) {
            e.setAttribute('aria-checked', !v);
            throw x;
          } finally {
            working = false;
            if (here('asks')) drawn = said(VIEW.asks());
          }
        }),
      );
      if (!j || Date.now() - pulled > 15000) {
        pulled = Date.now();
        (j ? settled() : Promise.resolve())
          .then(() => people.pals())
          .then(
            () => {
              if (!j && here('asks')) anew();
            },
            e => {
              if (!j && here('asks')) {
                s.querySelector('.slab i').textContent = people.why(e);
                s.querySelector('.slab b').textContent = 'Not here yet';
              }
            },
          );
      }
    },
  };
  return v;
};
ui.onResize(() => {
  if (here('asks') && $('#sheet').hidden && fitting() !== rowsOn) go('asks');
});
let pulled = 0;

/* ---------- adding a friend ---------- */
export function invite() {
  if (!signedIn())
    return join(
      () => {
        go('table');
        invite();
      },
      () => go('table'),
    );
  if (!people.known()?.link) people.pals().catch(() => {});
  const card = postcard({ ink: 'cobalt', big: 'Meow!', title: E.S.me.name, by: 'wants to play PepperDoku with you' });
  const post = link =>
      card.send(`Be my friend on PepperDoku, the puzzle where you find Pepper the napping cat! ${link}`),
    own = async () => {
      const link = people.known()?.link || (await people.pals())?.link;
      if (!link) throw Object.assign(new Error('Your link isn’t here yet. Try again in a moment.'), { told: true });
      return link;
    };
  const p = sheet(
    `<h2 class="ask2">Add a friend</h2><p>Send your link. They ask, you say yes, and then you see each other’s scores.</p>${row('asks', 'Requests')}${row('new', 'New link', 'The old one stops working')}${row('name', 'Ask by nickname')}${row('copy', 'Copy my link')}${row('send', 'Send my link', '', 'go')}`,
    {
      send: b => {
        const link = people.known()?.link;
        if (link) return post(link);
        press(b, async () => {
          await post(await own());
        });
      },
      copy: b =>
        press(b, async () => {
          const link = await own();
          try {
            await navigator.clipboard.writeText(link);
          } catch {
            return void toast('This browser didn’t let me copy it. Send my link shows it in full.', 4500);
          }
          toast('Copied. Paste it anywhere.');
        }), // some apps keep a picture and lose the words, so the link can go alone
      name: () => {
        closeSheet();
        go('seek');
      },
      asks: () => {
        closeSheet();
        go('asks');
      },
      new: b => {
        if (b.dataset.sure)
          return press(b, async () => {
            await people.newLink();
            closeSheet();
            toast('You have a new link. The old one no longer works.', 4000);
          });
        b.dataset.sure = 1;
        b.classList.add('sure');
        b.firstElementChild.textContent = 'Yes, change it';
      },
    },
  );
  card.ahead(p.querySelector('[data-a=send]'));
}
VIEW.seek = () => {
  const send = () => {
    const s = $('#seek'),
      i = s.querySelector('input'),
      n = i.value.trim();
    if (!n) return oops(s, 'Type their nickname first.', i);
    wait(
      s,
      'One moment…',
      async () => {
        const j = await people.ask(n);
        if (here('seek')) go('table');
        met(j);
      },
      i,
    );
  };
  return {
    ink: 'pink',
    cls: 'sign',
    title: 'Add a friend',
    note: 'Type their nickname. When they say yes, you see each other’s points.',
    back: () => go('table'),
    body: frame(
      'Ask away',
      cat('wave', 108, -52),
      '<label class="big"><span class="vh">Their nickname</span><input name="friend" maxlength="40" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Their nickname"></label>',
    ),
    acts: [['Ask them', send, 'go']],
    wire: s => {
      typed(s, send);
    },
  };
};
/** A board or a pack that was started while the answer was on its way comes first. */
const waits = [],
  playing = () => /^(play|open)$/.test(ui.cur.id),
  quiet = () => (playing() ? new Promise(r => waits.push(r)) : null);
onShow(() => {
  if (!playing()) waits.splice(0).forEach(f => f());
});
/** Somebody opened a friend's link. True when Pepper has something to ask or say about it. Everything stays in the link until it is answered, also through a reload. */
export async function arrive() {
  let j;
  try {
    j = await people.invited();
  } catch (e) {
    toast(people.why(e), 5000);
    return false;
  }
  if (!j) return false;
  await quiet();
  if (j.me) {
    toast('That’s your own link. Send it to a friend.', 4500);
    return false;
  }
  if (j.friends) {
    toast(`You and ${j.name} are friends already.`, 4000);
    return false;
  }
  const ask = async () => {
      closeSheet();
      home(5);
      try {
        met(await people.accept());
      } catch (e) {
        fail(e);
      }
    },
    ready = signedIn();
  ask.quiet = () => people.accept().then(met, fail);
  feel('success', 1);
  sheet(
    `<h2 class="ask2">Be friends with ${esc(j.name)}?</h2><p>Pepper asks ${esc(j.name)} first. After a yes, you two share a table and see how the other one is doing.</p>${row('n', 'No thanks')}${row('y', ready ? 'Ask to be friends' : 'Sign up and ask', '', 'go')}`,
    {
      n: () => {
        people.decline();
        closeSheet();
      },
      y: () => (ready ? ask() : join(ask, () => home())),
    },
    { ink: 'cobalt', shut: () => people.decline() },
  );
  $('#sheet .out').innerHTML = `<div class="duo">${pep(wears(j))}</div>`;
  return true;
}

/* ---------- looking after the leaderboard ---------- */
/** far: how many pieces to draw at once. The rest follows in a moment, and costs little: the browser looks at a card only when it comes near the screen, see .case in social.css. */
VIEW.review = (page = null, far = Math.ceil(innerHeight / 120)) => {
  const all = page
    ? page.parts.flatMap((p, i) => [
        `<h2 class="part-h">${esc(p.title)}</h2>`,
        ...(p.list.length
          ? p.list.map(
              (r, k) =>
                `<div class="case ${r.odd}"><b>${esc(r.name)}</b>${[r.why, ...r.signs]
                  .filter(Boolean)
                  .map(t => `<em>${esc(t)}</em>`)
                  .join(
                    '',
                  )}<p>${esc(r.facts)}</p><div>${r.acts.map((a, n) => `<button data-at="${i} ${k} ${n}">${esc(a.text)}</button>`).join('')}</div></div>`,
            )
          : [`<p class="fine">${esc(p.none)}</p>`]),
      ])
    : ['<p class="fine first" role="status">Fetching the list…</p>'];
  return {
    ink: 'violet',
    cls: 'sign',
    title: 'Lookout',
    note: 'Who waits for a look, and everybody on the board.',
    back: () => go('account'),
    body: `<div class="list plain cases">${all.splice(0, far).join('')}</div>`,
    wire: s => {
      if (!page)
        return void people.review().then(
          async j => {
            await settled();
            if (here('review')) go('review', j);
          },
          e => {
            if (here('review')) s.querySelector('.fine').textContent = people.why(e);
          },
        );
      const list = s.querySelector('.list');
      (async () => {
        while ((await settled(), await frames(7), all.length && list.isConnected && here('review')))
          list.insertAdjacentHTML('beforeend', all.splice(0, 8).join(''));
      })();
      list.onclick = e => {
        const b = e.target.closest('[data-at]');
        if (!b) return;
        const [i, k, n] = b.dataset.at.split(' '),
          a = page.parts[i].list[k].acts[n];
        if (a.twice && !b.dataset.sure) {
          b.dataset.sure = 1;
          b.textContent = 'Tap again to do it';
          b.classList.add('sure');
          return;
        }
        press(b, async () => {
          const j = await people.judge(a),
            y = list.scrollTop,
            l = [...list.children],
            top = l.findIndex(c => c.offsetTop + c.offsetHeight > y),
            off = y - l[top].offsetTop;
          if (!here('review')) return;
          const n = go('review', j, top + far).querySelector('.list');
          n.scrollTop =
            off +
            (n.children[top] || n.lastChild)
              .offsetTop; /* by the card on top: how high those above it are is only a guess */
        });
      };
    },
  };
};
