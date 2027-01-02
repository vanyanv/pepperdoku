// Asking somebody to be friends by their nickname.
import { SENT_NAME_MOST } from '../../rules/limits.js';
import { people } from '../../state/account/account.js';
import { met } from '../profile/profile.js';
import { formStep, sendForm, showMistake, wireForm } from '../../parts/form-step.js';
import { $, VIEW, cat, cur, go } from '../../ui/screens.js';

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
    if (cur.id === 'seek') go('table');
    met(answer);
  };
  sendForm(screen, 'One moment…', request, field);
}

VIEW.seek = () => ({
  ink: 'pink',
  cls: 'sign',
  title: 'Add a friend',
  note: 'Type their nickname. When they say yes, you see each other’s points.',
  back: () => go('table'),
  body: formStep(
    'Ask away',
    cat('wave', 108, -52),
    `<label class="big"><span class="vh">Their nickname</span><input name="friend" maxlength="${SENT_NAME_MOST}" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Their nickname"></label>`,
  ),
  acts: [['Ask them', send, 'go']],
  wire: screen => {
    wireForm(screen, send);
  },
});
