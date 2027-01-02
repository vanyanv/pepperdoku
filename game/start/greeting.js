// Pepper says hello to a new player, and brings a returning one a letter when an update has something new. Never over anything else.
import { within } from '../lib/waiting.js';
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import * as install from '../parts/install-sheet.js';
import { currentScreen, isOpen } from '../ui/current-screen.js';
import { calm } from '../ui/display-mode.js';
import { loadModule } from '../ui/screen-loader.js';
import { isSheetOpen } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { hasLink, openLink } from './sent-links.js';

const ACCOUNT_MS = 1500; // how long a friend's link waits for the account this browser forgot
const AFTER_HOME_MS = 700; // so that home has finished moving

const isHomeFree = () => isOpen('home') && !isSheetOpen();

/** Signs somebody back in whose browser forgot the game but not the account. Resolves to whether there was one. */
async function recallAccount() {
  try {
    if (!(await people.recall())) return false;
    if (/^(hello|home|shared)$/.test(currentScreen.id)) E.emit('adopt');
    const name = E.S.me.name ? `, ${E.S.me.name}` : '';
    toast(`Welcome back${name}. Everything you’ve done is here.`, 4000);
    return true;
  } catch {
    return false;
  }
}

async function greet(isNew) {
  if (isNew) {
    // the hello doesn't wait: hardly anybody has an account this browser forgot
    const recalled = recallAccount();
    // a friend's link asks whoever is signed in
    if (people.linked() && (await within(recalled, ACCOUNT_MS)) && !people.linked()) return;
  }
  if (await openLink()) return;
  if (!isHomeFree()) return;
  if (E.S.seen === E.VERSION) {
    if (!E.G) install.offer();
    return;
  }
  const tour = await loadModule('tour').catch(() => null); // offline before it was ever loaded: next time
  if (tour && isHomeFree() && !E.G) tour.greet();
}

/** At once for a new player and for a link, otherwise when home stands still. */
export function startGreeting() {
  const isNew = !E.S.seen && !E.S.lvl && !E.S.naps && !E.S.acct.on;
  if (isNew || hasLink()) greet(isNew);
  else setTimeout(greet, calm.matches ? 0 : AFTER_HOME_MS, isNew);
}
