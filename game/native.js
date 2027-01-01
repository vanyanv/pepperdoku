// The iPhone app's side of the game: the same files, inside Capacitor. On the website nothing in here does anything.
// The app's page has <meta name="pd-app"> and its shell puts window.Capacitor there. Every call may fail or never answer, and the game goes on.
const C = window.Capacitor,
  app = !!document.querySelector('meta[name="pd-app"]') && !!C;
const KEY = 'pepperdoku1',
  STAMP = KEY + 'at',
  COPY = 'save',
  TOKEN = 'session';
const HOME = 'https://pepperdoku.vercel.app'; // where the website is, for its Privacy and Support pages
const DEAD = {}; // what a call that got no answer in time comes to

/** One call to a plugin. Rejects when it isn't there, refuses, or takes longer than ms (0: as long as it likes, for things the player answers). */
function call(plugin, method, options = {}, ms = 4000) {
  return new Promise((yes, no) => {
    if (!app) return no(new Error('not in the app'));
    if (ms) setTimeout(no, ms, DEAD);
    Promise.resolve(C.Plugins[plugin][method](options)).then(yes, no);
  });
}
const quiet = (...a) => call(...a).catch(() => undefined);
function on(plugin, event, fn) {
  if (app)
    try {
      C.Plugins[plugin].addListener(event, fn)?.catch?.(() => {});
    } catch {}
}

/* ---------- the save: localStorage is the working copy, Preferences the one iOS never clears ---------- */
const read = k => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const sound = s => {
  try {
    const o = JSON.parse(s);
    return !!o && typeof o === 'object';
  } catch {
    return false;
  }
};
const mine = app ? read(KEY) : null,
  since = sound(mine) ? +read(STAMP) || 0 : -1; // what was here at the start, and from when
let known = false,
  stamp = Math.max(0, since),
  sent = '',
  timer = 0,
  late = null; // known: the copy has been read, so writing over it loses nothing
function bring({ value } = {}) {
  // the copy is "time save". Puts it back when it is newer than what was here at the start, and tells whether it did
  known = true;
  const m = /^(\d+) ([\s\S]+)$/.exec(value || '');
  if (!m || !sound(m[2])) {
    if (value == null && mine === null && !token) quiet('Pepper', 'keychainRemove', { key: TOKEN });
    return false;
  } // a fresh install: the keychain may still hold the last one's session
  if (+m[1] <= (since < 0 ? since : stamp)) return false; // stamp: what was played while a slow copy was on its way counts too. With nothing here at the start, the copy is worth more than a first minute
  try {
    localStorage.setItem(KEY, m[2]);
    localStorage.setItem(STAMP, m[1]);
    stamp = Math.max(stamp, +m[1]);
    sent = m[2];
    return true;
  } catch {
    return false;
  }
}
function flush() {
  // writes the copy now
  clearTimeout(timer);
  timer = 0;
  const s = app && known ? read(KEY) : null;
  if (!s || s === sent) return;
  sent = s;
  call('Preferences', 'set', { key: COPY, value: `${stamp} ${s}` }).catch(() => {
    if (sent === s) sent = '';
  }); // the next one tries again
}
/** After every save. Playing saves every few seconds, so the copy follows at a slower pace. */
function saved() {
  if (!app) return;
  stamp = Math.max(Date.now(), stamp + 1);
  try {
    localStorage.setItem(STAMP, stamp);
  } catch {}
  timer ||= setTimeout(flush, 3000);
}

/* ---------- the session: only ever in the keychain and in memory ---------- */
let token,
  asking = null,
  unkept = false; // token undefined: not read yet, null: there is none. unkept: the keychain has not taken the last change yet
const session = () =>
  token !== undefined
    ? (unkept && store(), Promise.resolve(token))
    : (asking ??= call('Pepper', 'keychainGet', { key: TOKEN })
        .then(r => {
          if (token === undefined) token = /^[0-9a-f]{64}$/.test(r?.value) ? r.value : null;
          return token;
        })
        .finally(() => {
          asking = null;
        })); // no answer is not the same as no session, so that one rejects
function store() {
  unkept = false;
  const t = token;
  (t
    ? call('Pepper', 'keychainSet', { key: TOKEN, value: t })
    : call('Pepper', 'keychainRemove', { key: TOKEN })
  ).catch(() => {
    if (token === t) unkept = true;
  });
} // the next call to the server tries again
function keep(t) {
  token = t || null;
  store();
}

/* ---------- things you feel ---------- */
const TELL = {
  '30,40,50': 'ERROR',
  '30,40,30': 'ERROR',
  60: 'WARNING',
  '20,50,20,50,60': 'SUCCESS',
  '20,50,40': 'SUCCESS',
  '20,40,20,40,60': 'SUCCESS',
}; // wrong, time's up, and the big wins have a feel of their own on iPhone
function buzz(p) {
  // patterns as in navigator.vibrate: on, off, on. The rest is one tap for each "on", as firm as it is long
  const all = [p].flat(),
    type = TELL[all];
  if (type) return quiet('Haptics', 'notification', { type });
  let at = 0;
  all.forEach((ms, i) => {
    if (i % 2 === 0) {
      const style = ms < 15 ? 'LIGHT' : ms < 40 ? 'MEDIUM' : 'HEAVY',
        go = () => quiet('Haptics', 'impact', { style });
      if (at) setTimeout(go, at);
      else go();
    }
    at += ms;
  });
}

/* ---------- sharing ---------- */
const base64 = blob =>
  new Promise((yes, no) => {
    const r = new FileReader();
    r.onload = () => yes(String(r.result).split(',')[1]);
    r.onerror = no;
    r.readAsDataURL(blob);
  });
/** Opens the share sheet, with a picture when there is one. Closing it is fine; anything else that goes wrong rejects. */
async function share({ text, blob, name }) {
  let files = null;
  if (blob)
    try {
      files = [
        (await call('Filesystem', 'writeFile', { path: name, data: await base64(blob), directory: 'CACHE' }, 8000)).uri,
      ];
    } catch {} // no room for the picture: the words still go
  const open = call('Share', 'share', { text, ...(files && { files }) }, 0).catch(e => {
    if (!/cancel/i.test(e?.message || '')) throw e;
  }); // it answers when the player is done with it
  await Promise.race([open, new Promise(r => setTimeout(r, 1500))]);
  open.catch(() => {});
}

/* ---------- the daily reminder: one for each of the next two weeks, so it stops by itself when nobody comes back ---------- */
const DAYS = 14,
  ids = Array.from({ length: DAYS }, (_, i) => ({ id: 100 + i }));
let planned = '',
  planning = Promise.resolve();
const WORDS = [
  'I found a new spot. Bet you can’t find me.',
  'Today’s puzzle is here. Come and look.',
  'It’s quiet here. Too quiet. Come find me?',
  'New puzzle, same cat. Where am I?',
];
/** hour: when to remind, or null for never. done: today's nap has been found already. */
function remind(hour, done) {
  const day = new Date(),
    plan = `${hour} ${done} ${day.toDateString()}`;
  if (!app || plan === planned) return;
  planned = plan;
  const list =
    hour == null
      ? []
      : ids
          .map(({ id }, i) => ({
            id,
            title: 'Daily puzzle',
            body: WORDS[(day.getDate() + i) % WORDS.length],
            schedule: { at: new Date(day.getFullYear(), day.getMonth(), day.getDate() + i, hour) },
          }))
          .filter((n, i) => n.schedule.at > Date.now() + 60000 && (i || !done));
  planning = planning.then(async () => {
    const again = () => {
      if (planned === plan) planned = '';
    };
    await call('LocalNotifications', 'cancel', { notifications: ids }).catch(again);
    if (list.length) await call('LocalNotifications', 'schedule', { notifications: list }).catch(again);
  });
}
const mayRemind = async () => (await quiet('LocalNotifications', 'requestPermissions', {}, 0))?.display === 'granted';

/** Opens a page of the website: in the app's own browser sheet. */
const visit = path =>
  call('Browser', 'open', { url: HOME + path }).catch(() => {
    window.open(HOME + path, '_blank');
  });

if (app) {
  // the save has to be there before the game reads it. With one here already there is less to wait for
  let over = false;
  const got = call('Preferences', 'get', { key: COPY }, 0).then(
    r => {
      const back = bring(r);
      if (over && back) late?.();
    },
    () => {
      if (sound(mine)) known = true;
    },
  );
  await Promise.race([got, new Promise(r => setTimeout(r, sound(mine) ? 300 : 1500))]);
  over = true;
}

export const native = {
  app,
  home: HOME,
  call,
  on,
  saved,
  flush,
  buzz,
  share,
  remind,
  mayRemind,
  visit,
  session,
  keep,
  /** Runs when the copy answered too late for the start and turned out newer. */
  set late(fn) {
    late = fn;
  },
  /** The app went to the background, or came back. Notifications and calls that only cover it don't count. */
  watch(rest, wake) {
    on('App', 'pause', rest);
    on('App', 'resume', wake);
  },
  tapped(fn) {
    on('LocalNotifications', 'localNotificationActionPerformed', fn);
  },
  /** Is the player under 13? What iOS knows: { known, under }. It may show a sheet of its own, so this takes as long as it likes. launch: only where the law asks for it. */
  age: launch => call('Age', 'range', { launch: !!launch }, 0),
  ready: () => {
    quiet('SplashScreen', 'hide');
  },
  review: () => {
    quiet('Pepper', 'askReview');
  },
};
