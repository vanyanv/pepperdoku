// The iPhone app's side of the game, for everybody else: `native`. On the website nothing in here does anything, and native.app is false.
// Importing this waits until the app put its copy of the save back, see app-save.js.
import { SITE_URL } from '../config.js';
import { copySave, copySaveSoon, whenCopyIsLate } from './app-save.js';
import { keepSession, readSession } from './app-session.js';
import { shareFromApp } from './app-share.js';
import { call, callQuietly, isApp, listen } from './capacitor.js';
import { mayRemind, planReminders } from './daily-reminder.js';
import { buzz } from './haptics.js';

export const native = {
  app: isApp,
  /** The website's address, for its Privacy and Support pages. */
  home: SITE_URL,
  call,
  on: listen,
  saved: copySaveSoon,
  flush: copySave,
  buzz,
  share: shareFromApp,
  remind: planReminders,
  mayRemind,
  session: readSession,
  keep: keepSession,
  /** Runs when the copy of the save answered too late for the start and turned out newer. */
  set late(listener) {
    whenCopyIsLate(listener);
  },
  /** Opens a page of the website: in the app's own browser sheet. */
  visit: path =>
    call('Browser', 'open', { url: SITE_URL + path }).catch(() => {
      window.open(SITE_URL + path, '_blank');
    }),
  /** The app went to the background, or came back. Notifications and calls that only cover it don't count. */
  watch(rest, wake) {
    listen('App', 'pause', rest);
    listen('App', 'resume', wake);
  },
  /** The player tapped a reminder. */
  tapped(listener) {
    listen('LocalNotifications', 'localNotificationActionPerformed', listener);
  },
  /** Is the player under 13? What iOS knows: { known, under }. It may show a sheet of its own, so this takes as long as it likes. launch: only where the law asks for it. */
  age: launch => call('Age', 'range', { launch: !!launch }, 0),
  /** The first screen stands: takes the app's start picture away. */
  ready() {
    callQuietly('SplashScreen', 'hide');
  },
  review() {
    callQuietly('Pepper', 'askReview');
  },
};
