// Signing up or in by email: the address, and the six digits that come by mail.
import { escapeHtml } from '../../lib/text.js';
import { LOGIN_CODE_DIGITS } from '../../rules/limits.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import {
  clearMistake,
  formStep,
  holdForms,
  isSending,
  mistakeText,
  sendForm,
  showMistake,
  wireForm,
} from '../../parts/form-step.js';
import { leaveJoin } from '../../parts/join.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { toast } from '../../ui/toast.js';

let email = '';
/** Another player's address doesn't linger on this device. */
export const forgetEmail = () => {
  email = '';
};
/** An address as HTML. A long one breaks at the @ first. */
export const emailHtml = address => escapeHtml(address).replace('@', '@<wbr>');

/* ---------- the address ---------- */
function sendAddress() {
  const screen = $('#email'),
    field = screen.querySelector('input'),
    address = field.value.trim();
  if (!address) {
    showMistake(screen, 'Type your email first.', field);
    return;
  }
  if (!/^\S+@\S+\.\S{2,}$/.test(address)) {
    showMistake(screen, 'That doesn’t look like an email yet. Check it and try again.', field);
    return;
  }
  const request = async () => {
    await people.sendCode(address);
    email = address;
    if (currentScreen.id === 'email') openScreen('code');
  };
  sendForm(screen, 'Sending…', request, field);
}
VIEW.email = () => ({
  ink: 'marigold',
  cls: 'sign',
  title: 'Your email',
  note: `We send you a code. You don’t need a password.${E.S.packs.log ? ' If your account has cards already, those stay, and packs opened here turn back into treats.' : ''}`,
  back: leaveJoin,
  body: formStep(
    'Hello you',
    pepperInPose('wave', 108, -52),
    `<label class="big"><span class="vh">Your email</span><input type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="200" placeholder="you@example.com" value="${escapeHtml(email)}"></label>`,
  ),
  acts: [
    ['Send my code', sendAddress, 'go'],
    ['Privacy', () => openScreen('privacy', () => openScreen('email'))],
  ],
  wire: screen => {
    wireForm(screen, sendAddress);
  },
});

/* ---------- the digits ---------- */
const digitsIn = field => field.value.replace(/\D/g, '').slice(0, LOGIN_CODE_DIGITS);
/** Shows what is in the field, which nobody sees itself, as six big digits. Returns them. */
function drawDigits(screen) {
  const digits = digitsIn(screen.querySelector('input'));
  screen.querySelectorAll('.six i').forEach((box, i) => {
    box.textContent = digits[i] || '';
    box.className = i === digits.length ? 'at' : '';
  });
  return digits;
}
function enterCode() {
  const screen = $('#code'),
    field = screen.querySelector('input'),
    digits = digitsIn(field);
  if (isSending()) return;
  if (digits.length < LOGIN_CODE_DIGITS) {
    showMistake(screen, 'Type all six digits from the email.', field);
    return;
  }
  const request = async () => {
    let answer;
    try {
      answer = await people.enterCode(digits);
    } catch (error) {
      if (error.no) field.value = '';
      drawDigits(screen);
      throw error;
    }
    if (currentScreen.id !== 'code' && !answer.other) return;
    if (answer.isNew) openScreen('nick');
    else openScreen('hi', true);
  };
  sendForm(screen, 'One moment…', request, field);
}
function sendAgain(button) {
  const screen = $('#code');
  if (isSending() || people.wait() > 0) return;
  button.setAttribute('aria-disabled', 'true');
  holdForms(() => people.sendCode(email)).then(
    () => {
      clearMistake(screen);
      toast('A new code is on its way.');
    },
    error => {
      if (currentScreen.id === 'code') showMistake(screen, mistakeText(error));
    },
  );
}
/** The button for another code says how long it has to wait. */
function countDown(button) {
  const count = () => {
      if (!button.isConnected || currentScreen.id !== 'code') {
        clearInterval(timer);
        return;
      }
      const seconds = people.wait(),
        text = seconds > 0 ? `New code 0:${String(seconds).padStart(2, '0')}` : 'New code';
      if (button.textContent !== text) button.textContent = text;
      if (seconds > 0 || !isSending()) button.setAttribute('aria-disabled', seconds > 0);
    },
    timer = setInterval(count, 500);
  count();
}
VIEW.code = () => ({
  ink: 'cobalt',
  cls: 'sign',
  title: 'Six digits',
  note: `<span class="em">${emailHtml(email)}</span>Not there? Look in junk.`,
  back: () => openScreen('email'),
  body: formStep(
    'You’ve got mail',
    pepperInPose('mail', 104, -46),
    `<label class="six"><span class="vh">The six digits</span><input name="code" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" autocorrect="off" spellcheck="false" enterkeyhint="done">${'<i></i>'.repeat(LOGIN_CODE_DIGITS)}</label>`,
  ),
  acts: [
    ['Let me in', enterCode, 'go'],
    ['New code', sendAgain],
  ],
  wire: screen => {
    const field = wireForm(screen, enterCode);
    drawDigits(screen);
    // no maxlength: a pasted "482 913" is longer than six
    field.oninput = () => {
      const digits = drawDigits(screen);
      if (field.value !== digits) field.value = digits;
      feel('selection', 1);
      if (digits.length === LOGIN_CODE_DIGITS) enterCode();
    };
    // the whole email may be on the clipboard
    field.onpaste = event => {
      const code = /\d{3}\s?\d{3}/.exec(event.clipboardData?.getData('text') || '')?.[0];
      if (!code) return;
      event.preventDefault();
      field.value = code;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    countDown(screen.querySelectorAll('.acts button')[1]);
  },
});
