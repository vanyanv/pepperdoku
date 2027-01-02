// The saved game in the iPhone app. localStorage is the working copy, and iOS may clear it. Preferences holds a second one that iOS never clears.
// This file waits at the end until the copy was read, because state/game.js reads the save right after it.
import { STORAGE } from '../config.js';
import { within } from '../lib/waiting.js';
import { forgetOldSession } from './app-session.js';
import { call, isApp } from './capacitor.js';

const COPY = 'save';
const COPY_EVERY = 3000; // ms. Playing saves every few seconds, and the copy follows at a slower pace
// how long the start waits for the copy, with a save here already and without
const WAIT_MS = 300,
  WAIT_EMPTY_MS = 1500;

function read(name) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
function isSave(text) {
  try {
    const save = JSON.parse(text);
    return !!save && typeof save === 'object';
  } catch {
    return false;
  }
}

// what was here at the start, and from when
const atStart = isApp ? read(STORAGE.save) : null,
  hasSave = isSave(atStart),
  savedAt = hasSave ? +read(STORAGE.saveTime) || 0 : -1;

let isCopyKnown = false; // it has been read, so writing over it loses nothing
let stamp = Math.max(0, savedAt); // time of the newest save
let copied = ''; // what the copy holds
let timer = 0;
let onLateCopy = null;

/** The copy is "time save". Puts it back when it is newer than what was here at the start, and tells whether it did. */
function putBack({ value } = {}) {
  isCopyKnown = true;
  const [, time, save] = /^(\d+) ([\s\S]+)$/.exec(value || '') || [];
  if (!time || !isSave(save)) {
    if (value == null && atStart === null) forgetOldSession();
    return false;
  }
  // stamp: what was played while a slow copy was on its way counts, too. With nothing here at the start, the copy is worth more than a first minute
  if (+time <= (savedAt < 0 ? savedAt : stamp)) return false;
  try {
    localStorage.setItem(STORAGE.save, save);
    localStorage.setItem(STORAGE.saveTime, time);
    stamp = Math.max(stamp, +time);
    copied = save;
    return true;
  } catch {
    return false;
  }
}

/** Writes the copy now. */
export function copySave() {
  clearTimeout(timer);
  timer = 0;
  const save = isApp && isCopyKnown ? read(STORAGE.save) : null;
  if (!save || save === copied) return;
  copied = save;
  // when it fails the next one tries again
  call('Preferences', 'set', { key: COPY, value: `${stamp} ${save}` }).catch(() => {
    if (copied === save) copied = '';
  });
}

/** After every save. */
export function copySaveSoon() {
  if (!isApp) return;
  stamp = Math.max(Date.now(), stamp + 1);
  try {
    localStorage.setItem(STORAGE.saveTime, stamp);
  } catch {} // no room: the save itself says so, see start/game-notices.js
  timer ||= setTimeout(copySave, COPY_EVERY);
}

/** Runs `listener` when the copy answered too late for the start and turned out newer. */
export const whenCopyIsLate = listener => {
  onLateCopy = listener;
};

if (isApp) {
  let hasStarted = false;
  const answer = call('Preferences', 'get', { key: COPY }, 0).then(
    copy => {
      const isNewer = putBack(copy);
      if (hasStarted && isNewer) onLateCopy?.();
    },
    () => {
      if (hasSave) isCopyKnown = true;
    },
  );
  await within(answer, hasSave ? WAIT_MS : WAIT_EMPTY_MS);
  hasStarted = true;
}
