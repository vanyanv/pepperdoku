// The account: nickname, email, signing out and deleting it all.
import { counted } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { formStep } from '../../parts/form-step.js';
import { join, whatYouHave } from '../../parts/join.js';
import { askFirst } from '../../ui/ask.js';
import { $ } from '../../lib/dom.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen, goHome, setBack } from '../../ui/open-screen.js';
import { pepperInPose, pepperChangedClothes, pepperInOutfit } from '../../parts/pepper-pictures.js';
import { closeSheet } from '../../ui/sheet.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onEach } from '../../ui/buttons.js';
import { toast } from '../../ui/toast.js';
import { emailHtml, forgetEmail } from './email-step.js';

/* ---------- what the rows do ---------- */
const signOut = () =>
  askFirst(
    'Sign out?',
    'Everything stays on your account. Sign in again and it all comes back.',
    'Sign out',
    'Stay',
    async () => {
      await people.signOut();
      forgetEmail();
      openScreen('hello');
      toast('Signed out. Your game is waiting on your account.', 4000);
    },
  );
const signOutOthers = () =>
  askFirst(
    'Sign out everywhere else?',
    'Only this device stays signed in. What the others have on them stays there.',
    'Sign them out',
    'Cancel',
    async () => {
      const devices = await people.signOutOthers();
      closeSheet();
      toast(devices ? `${counted(devices, 'other device')} signed out.` : 'No other device was signed in.', 4000);
    },
  );
const deleteAccount = () =>
  askFirst(
    'Delete everything?',
    `Your scores, friends, email and progress go for good: ${whatYouHave()}. Nobody can bring them back, not even Pepper.`,
    'Delete it all',
    'Keep it',
    async () => {
      await people.erase();
      forgetEmail();
      openScreen('gone');
    },
    'sure',
  );
/** Accounts that look after the game can try every outfit. A borrowed one goes back at the end, for everybody who looks. */
function switchOutfits(isOn) {
  people.lend(isOn);
  if (cards.wear === 'none') cards.setWear('none');
  pepperChangedClothes();
  openScreen('account');
  $('#account [data-k=suits]').focus({ preventScroll: true });
}

/* ---------- the page ---------- */
const row = (key, name) => `<button class="line" data-k="${key}"><span>${name}</span></button>`;
function accountRows(me) {
  return [
    `<button class="line" data-k="name"><span>Nickname</span><small>${escapeHtml(me.name || 'Pick one')}</small></button>`,
    row('sees', 'Who sees what'),
    `<div class="line fact"><span>Email<small>It can’t be changed yet.</small></span><small class="addr">${emailHtml(me.email)}</small></div>`,
    me.boss ? row('review', 'Look after the leaderboard') : '',
    me.suits
      ? `<button class="line two2" data-k="suits" role="switch" aria-checked="${me.lent}"><span>Try every outfit</span><span class="sw"></span></button>`
      : '',
    row('out', 'Sign out'),
    row('others', 'Sign out other devices'),
    row('del', 'Delete my account'),
  ].join('');
}
VIEW.account = () => {
  const me = people.me();
  if (!me.on) {
    setTimeout(join);
    return null;
  }
  const actions = {
    name: () => openScreen('nick', !!me.name),
    sees: () => openScreen('sees', () => openScreen('account')),
    review: () => openScreen('review'),
    suits: () => switchOutfits(!me.lent),
    out: signOut,
    others: signOutOthers,
    del: deleteAccount,
  };
  return {
    ink: 'leaf',
    cls: 'sign',
    title: 'Account',
    note: E.S.acct.dirty ? 'The last bit gets saved as soon as you’re online.' : 'Everything is saved.',
    back: () => goHome(),
    body: `<div class="list plain"><div class="acchead" style="--c:${inkColor('leaf')}"><span class="fit"><span>${escapeHtml(me.name || 'Hello')}</span></span>${pepperInOutfit()}</div>${accountRows(me)}<p class="fine">Your email is only for signing in. No newsletters, and nobody else ever sees it.</p></div>`,
    wire: screen => onEach(screen, '[data-k]', button => actions[button.dataset.k]()),
  };
};

VIEW.gone = () => ({
  ink: 'marigold',
  cls: 'sign',
  title: 'All deleted',
  note: 'Your scores, friends and email are gone too. You can still play, starting fresh.',
  back: null,
  body: formStep('Bye for now', pepperInPose('yarn', 112, -22)),
  acts: [['Start fresh', () => openScreen('hello'), 'go']],
  wire: () => setBack('gone', () => openScreen('hello')),
});

// The saved game is another one now: what these pages said about the player before doesn't linger.
E.on('adopt', () => {
  for (const id of ['email', 'code', 'nick', 'account']) if (currentScreen.id !== id) $('#' + id)?.replaceChildren();
});
