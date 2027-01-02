// The player leaves the game for a while and comes back: what has to be kept and planned before, and what may have changed since.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { center } from '../state/game-center.js';
import { audio } from '../sound/game-sounds.js';
import { native } from '../platform/iphone.js';
import { isOpen } from '../ui/current-screen.js';
import { refreshHome } from '../ui/home-slot.js';
import { goHome, openScreen } from '../ui/open-screen.js';
import { isSheetOpen } from '../ui/sheet.js';
import { standing } from '../screens/home/home.js';

/** Plans the daily reminder in the iPhone app, or takes it back. */
export const planReminder = () => native.remind(E.S.set.nap ? E.S.set.napAt : null, !!E.S.daily[E.dayKey()]);

let day = E.dayKey(); // when the player was last here

function leave() {
  native.flush();
  planReminder();
}

function comeBack() {
  planReminder();
  if (E.dayKey() !== day) {
    day = E.dayKey();
    if (isOpen('home') || isOpen('month')) goHome();
  } else if (isOpen('home')) {
    refreshHome();
    standing();
  }
}

/** A browser only lets sound begin at a touch. */
export function wakeSoundAtFirstTouch() {
  addEventListener('pointerdown', () => audio.unlock(), { capture: true, passive: true });
  addEventListener('touchend', () => audio.unlock(), { passive: true }); // some iPhones only wake sound here
}

/** Listens for the game going to the background and coming back. */
export function followLeaving() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leave();
    else comeBack();
  });
  // the app hears it from iOS as well, which is surer
  native.watch(
    () => {
      audio.rest(true);
      E.rest();
      leave();
    },
    () => {
      audio.rest(false);
      E.wake();
      comeBack();
    },
  );
}

/** What only the iPhone app tells us: a save that was kept, a newer copy that came late, a tap on the reminder. */
export function followApp() {
  E.on('saved', () => native.saved());
  native.late = () => {
    E.adopt('Welcome back. Everything you’ve done is here.');
    center.again();
    planReminder();
    people.refresh();
  };
  native.tapped(() => {
    if (isOpen('home') && !isSheetOpen()) openScreen('month');
  });
}
