// Keeps the saved game: reads it, writes it down, and stays in step with other tabs. It lives in this browser only; accounts have a copy on the server.
//
// A move is written down when the browser has a moment, at most a second or two later. A slip, a win, a pack, leaving a board and going to
// the background are written at once.
import { STORAGE } from '../config.js';
import { emptyPurse } from './collection/saved-purse.js';
import { freshSave, keepUnknownFields, mergeSave, repairSave } from './save-format.js';

const KEY = STORAGE.save;
// A copy of the game from before the packs, still open in another tab, writes the save back without them. So they are kept a second time.
const SPARE_KEY = STORAGE.savePacks;
const SPARE_FIELDS = ['jar', 'packs', 'picks'];

// After 15,000 levels the hearts and best times are nearly all of the save, and no move changes them, so their text is kept.
const LONG_FIELDS = ['stars', 'best'];

const QUIET = 150; // ms without another move before a save starts
const IDLE_LATEST = 800; // ms it waits for the browser to have a moment
const LONGEST_WAIT = 1500; // ms that new moves may put a save off

const now = () => performance.now();

export function createSave(game) {
  const { emit, toast } = game.events;
  let disk = null; // what this tab last read or wrote; anything else there came from another tab
  let quietTimer = 0;
  let idleTimer = 0;
  let waitingSince = 0;

  // The texts of the long fields are in step with them, because only setNumber() changes them, and an account or another tab brings new objects,
  // which saveAsText() sees. `isTextOld` says that a text may be out of date all the same.
  const texts = {};
  let isTextOld = true;

  /* ---------- reading ---------- */
  function rescuePacks() {
    const spare = JSON.parse(localStorage.getItem(SPARE_KEY));
    const { progress } = game;
    if (spare && spare.key === progress.me.key && spare.who === progress.acct.email)
      for (const name of SPARE_FIELDS) progress[name] = mergeSave(emptyPurse()[name], spare[name]);
  }

  function load() {
    game.progress = freshSave();
    try {
      disk = localStorage.getItem(KEY);
      const saved = JSON.parse(disk);
      game.progress = mergeSave(game.progress, saved);
      const { progress } = game;
      keepUnknownFields(progress, saved);
      if (saved && progress.lvl >= 0 && !('jar' in saved)) rescuePacks();
      // only players who are new since 2.6 start with the squares around her crossed off
      const isOlder = saved?.lvl > 0 || saved?.naps > 0 || saved?.acct?.on;
      if (typeof saved?.set?.near !== 'boolean' && isOlder) progress.set.near = false;
    } catch {} // nothing there, or nothing that can be read: what was understood so far counts
    repairSave(game.progress);
  }

  /* ---------- writing ---------- */
  /** The save as text. The long fields only when they have changed. */
  function saveAsText() {
    const { progress } = game;
    for (const name of LONG_FIELDS)
      if (isTextOld || texts[name]?.of !== progress[name])
        texts[name] = {
          of: progress[name],
          text: JSON.stringify(progress[name]),
          isNumbersOnly: Object.values(progress[name]).every(Number.isFinite), // which setNumber() counts on
        };
    let out = '';
    for (const name of Object.keys(progress)) {
      const text = LONG_FIELDS.includes(name) ? texts[name].text : JSON.stringify(progress[name]);
      if (text !== undefined) out += `${out ? ',' : '{'}${JSON.stringify(name)}:${text}`;
    }
    return out + '}';
  }

  function writeSpare() {
    const { jar, packs, picks, me, acct } = game.progress;
    if (jar.on) localStorage.setItem(SPARE_KEY, JSON.stringify({ key: me.key, who: acct.email, jar, packs, picks }));
  }

  /** Writes at once. true: written. false: this browser isn't saving right now. undefined: another tab had moved on, and this one caught up with it. */
  function write() {
    clearTimeout(quietTimer);
    if (idleTimer) cancelIdleCallback(idleTimer);
    quietTimer = idleTimer = waitingSince = 0;
    game.boards.keep();
    try {
      const there = localStorage.getItem(KEY);
      if (there !== null && there !== disk) return adopt();
      const text = saveAsText();
      localStorage.setItem(KEY, text);
      disk = text;
      isTextOld = false;
      writeSpare();
    } catch {
      return false;
    }
    emit('saved');
    return true;
  }

  /** The same, with everything written out anew, to be sure. For the way to the background, which may be the last moment there is. */
  function writeAll() {
    isTextOld = true;
    return write();
  }

  /** Writes when the browser has a moment. */
  function writeSoon() {
    const time = now();
    if (!waitingSince) waitingSince = time;
    else if (time - waitingSince > LONGEST_WAIT) return;
    clearTimeout(quietTimer);
    quietTimer = setTimeout(() => {
      if (globalThis.requestIdleCallback) {
        cancelIdleCallback(idleTimer);
        idleTimer = requestIdleCallback(write, { timeout: IDLE_LATEST });
      } else write();
    }, QUIET);
  }

  /** Changes one number in a long field: always use this for `stars` and `best`. Their text is changed along with it, when that is easy, so that winning doesn't write out 15,000 levels again. */
  function setNumber(name, id, value) {
    const field = game.progress[name];
    const kept = texts[name];
    const before = field[id];
    field[id] = value;
    if (!kept || kept.of !== field || !kept.isNumbersOnly || isTextOld) {
      isTextOld = true;
      return;
    }
    if (before === value) return;
    const key = `"${id}":`;
    const at = kept.text.indexOf(key);
    if (at >= 0) {
      const from = at + key.length;
      const end = /[,}]/g;
      end.lastIndex = from;
      kept.text = kept.text.slice(0, from) + value + kept.text.slice(end.exec(kept.text).index);
      return;
    }
    // a new one goes to the end, when it belongs there: a browser writes numbers as names in rising order
    const last = /"(\d+)":[^,"]*\}$/.exec(kept.text.slice(-60));
    if (last && +last[1] < id) kept.text = `${kept.text.slice(0, -1)},${key}${value}}`;
    else isTextOld = true;
  }

  /* ---------- other tabs ---------- */
  /**
   * Takes over what is on the disk. Two tabs must not overwrite each other, or lives and hints spent in one would come back in the other: the last one used wins.
   * why: what to tell the player, when it isn't about another tab
   */
  function adopt(why) {
    const had = !!game.board;
    clearTimeout(quietTimer);
    game.boards.drop();
    load();
    emit('adopt', { why: why ? 'late' : 'tab', had });
    if (why || had) toast(why || 'PepperDoku was used in another tab, so this one caught up.', 4500);
  }

  /** The browser says that the storage was changed from outside this tab. */
  function onStorage(event) {
    if (event.key === KEY && event.newValue !== null && event.newValue !== disk) adopt();
  }

  /** The second copy of the packs goes with whoever leaves this device. */
  function forgetSpare() {
    try {
      localStorage.removeItem(SPARE_KEY);
    } catch {}
  }

  return { load, write, writeAll, writeSoon, setNumber, adopt, onStorage, forgetSpare };
}
