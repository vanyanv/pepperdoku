// Asking somebody to be friends by their nickname.
import { SENT_NAME_MOST } from '../../rules/limits.js';
import { people } from '../../state/account/account.js';
import { sayFriends } from '../../parts/open-player.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { currentScreen } from '../../ui/current-screen.js';
import { formStep, sendForm, showMistake, wireForm } from '../../parts/form-step.js';

function send() {
  const screen = $('#seek'),
    field = screen.querySelector('input'),
    name = field.value.trim();
  if (!name) {
    showMistake(screen, 'Type their nickname first.', field);
    return;
  }
  const request = async () => {
    const answer = await people.ask(name);
    if (currentScreen.id === 'seek') openScreen('asks', answer.now ? 'friends' : 'sent');
    sayFriends(answer);
  };
  sendForm(screen, 'One moment…', request, field);
}

// back: where its corner leads, when that isn't the page before
VIEW.seek = back => ({
  ink: 'pink',
  cls: 'sign',
  title: 'Add a friend',
  note: 'Type their nickname. When they say yes, you see each other’s points.',
  back,
  start: () => openScreen('asks'),
  body: formStep(
    'Ask away',
    pepperInPose('wave', 108, -52),
    `<label class="big"><span class="vh">Their nickname</span><input name="friend" maxlength="${SENT_NAME_MOST}" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Their nickname"></label>`,
  ),
  acts: [['Ask them', send, 'go']],
  wire: screen => {
    wireForm(screen, send);
  },
});
