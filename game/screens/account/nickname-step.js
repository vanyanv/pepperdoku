// Picking a nickname, while signing up or later from the account page.
import { outfitPicture } from '../../art.js';
import { randomItem } from '../../lib/random.js';
import { escapeHtml } from '../../lib/text.js';
import { NICKNAME_LEAST, NICKNAME_MOST } from '../../rules/limits.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { clearMistake, formStep, isSending, sendForm, showMistake, wireForm } from '../../parts/form-step.js';
import { leaveJoin } from '../../parts/join.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { toast } from '../../ui/toast.js';

// Two words and at most 14 letters, so there are enough for everybody. Once one was taken, a number goes along.
const FIRST_WORDS =
    'Sofa Blanket Moon Captain Sock Toast Midnight Box Sleepy Cozy Cloud Pillow Sunny Velvet Pocket Snack'.split(' '),
  SECOND_WORDS = 'Pirate Thief Whisker Nap Hunter Paws Loaf Inspector Tiger Dreamer Bandit Star Yawn Scout'.split(' ');
let wasTaken = false;
function randomNickname() {
  for (;;) {
    const number = wasTaken ? (2 + Math.random() * 97) | 0 : '',
      name = randomItem(FIRST_WORDS) + randomItem(SECOND_WORDS) + number;
    if (name.length <= NICKNAME_MOST) return name;
  }
}

function saveNickname(isChange) {
  const screen = $('#nick'),
    field = screen.querySelector('input'),
    name = field.value.trim();
  if (name.length < NICKNAME_LEAST) {
    showMistake(screen, 'Type a nickname first, or tap Pick one.', field);
    return;
  }
  if (isChange && name === E.S.me.name) {
    openScreen('account');
    return;
  }
  const request = async () => {
    try {
      await people.setName(name);
    } catch (error) {
      wasTaken ||= /already has/.test(error.message);
      throw error;
    }
    if (currentScreen.id !== 'nick') return;
    if (isChange) {
      openScreen('account');
      toast('Nickname changed.');
    } else openScreen('hi');
  };
  sendForm(screen, 'One moment…', request, field);
}
function pickOne() {
  if (isSending()) return;
  const screen = $('#nick');
  screen.querySelector('input').value = randomNickname();
  clearMistake(screen);
  feel('selection');
}

/** isChange: from the account page, where there is a nickname already. */
VIEW.nick = (isChange = false) => {
  const save = () => saveNickname(isChange);
  return {
    ink: 'tomato',
    cls: 'sign',
    title: 'Your nickname',
    note: 'Others see it with your outfit, three cards and your scores. Never your email.',
    back: isChange ? () => openScreen('account') : leaveJoin,
    body: formStep(
      'Who’s this?',
      `<img class="who fitted" src="${outfitPicture('detective')}" alt="" style="--w:152;--y:-88;--x:51.6%">`,
      `<label class="big"><span class="vh">Your nickname</span><input name="nickname" maxlength="${NICKNAME_MOST}" autocomplete="nickname" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Up to ${NICKNAME_MOST} letters" value="${escapeHtml(isChange ? E.S.me.name : '')}"></label>`,
    ),
    acts: [
      ['That’s me', save, 'go'],
      ['Pick one', pickOne],
    ],
    wire: screen => {
      wireForm(screen, save);
    },
  };
};
