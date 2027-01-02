// What you can do about another player: remove them as a friend, report them, hide them.
import { escapeHtml } from '../../lib/text.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import { pressButton } from '../../ui/press-button.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { openScreen } from '../../ui/open-screen.js';
import { toast } from '../../ui/toast.js';
import { askFirst } from '../../ui/ask.js';

const TOAST_MS = 4000;

function remove(name, back) {
  const shownName = escapeHtml(name);
  askFirst(
    `Remove ${shownName} from your friends?`,
    `${shownName} won’t be told.`,
    'Remove',
    'Keep',
    async () => {
      await people.drop(name);
      back();
      toast('Removed.');
    },
    'sure',
  );
}
function report(name) {
  const send = what => button =>
    pressButton(button, async () => {
      await people.report(name, what);
      closeSheet();
      toast('Thank you. A person will take a look.', TOAST_MS);
    });
  openSheet(
    `<h2 class="ask2">What’s wrong?</h2>${sheetRow('name', 'The name is rude')}${sheetRow('else', 'Something else')}${sheetRow('n', 'Never mind', '', 'quiet')}`,
    { name: send('name'), else: send('other'), n: closeSheet },
  );
}
function hide(name, back) {
  people.hide(name);
  E.emit('hid');
  back();
  toast(`${name} is hidden. You can undo that in Settings.`, TOAST_MS);
}
/** Hiding a friend ends the friendship, and showing them again doesn't bring it back. */
const askToHide = (name, back) =>
  askFirst(
    `Hide ${escapeHtml(name)}?`,
    'You won’t be friends any more.',
    'Hide',
    'Cancel',
    async () => hide(name, back),
    'sure',
  );

/** The sheet behind More. back: where to go once they are no friend any more. */
export function askWhatToDo(name, isFriend, back) {
  const forFriends = isFriend
    ? sheetRow('near', 'Leaderboard', 'You and your friends') + sheetRow('drop', 'Remove', 'As a friend')
    : '';
  openSheet(
    `<h2 class="ask2">${escapeHtml(name)}</h2>${forFriends}${sheetRow('rep', 'Report')}${sheetRow('hide', 'Hide', 'For both of you')}${sheetRow('n', 'Never mind', '', 'quiet')}`,
    {
      n: closeSheet,
      near: () => {
        closeSheet();
        openScreen('table', null, 'friends');
      },
      drop: () => remove(name, back),
      rep: () => report(name),
      hide: () => (isFriend ? askToHide(name, back) : hide(name, back)),
    },
  );
}
