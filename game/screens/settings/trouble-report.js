// "Something's wrong?": what is wrong, picked from a list. Only somebody with an account, who is 13 or older, can add words of their own.
import { TROUBLE_TEXT_MOST } from '../../rules/limits.js';
import { people } from '../../state/account/account.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { toast } from '../../ui/toast.js';

/** The first word goes to the server, which knows only TROUBLE_KINDS in rules/limits.js. */
const WRONG = [
  ['load', 'Something doesn’t load'],
  ['board', 'The board acts up'],
  ['cards', 'Cards or treats are missing'],
  ['sign', 'I can’t sign in'],
  ['look', 'It looks wrong'],
  ['other', 'Something else'],
];

/** button: waits as long as the report is on its way */
async function send(kind, text, button) {
  if (button.disabled) return;
  button.disabled = true;
  try {
    await people.trouble(kind, text);
    closeSheet();
    toast('Thank you. Somebody will look at it.', 4000);
  } catch (e) {
    button.disabled = false;
    toast(people.why(e), 4000);
  }
}
function askForWords(kind, title) {
  const panel = openSheet(
    `<h2 class="ask2">${title}</h2><form class="tell" novalidate><textarea maxlength="${TROUBLE_TEXT_MOST}" rows="4" aria-label="What happened? You can leave this empty" placeholder="What happened? You can leave this empty."></textarea></form><p>Please leave out names and addresses. We also get your version, screen size and browser.</p>${sheetRow('n', 'Never mind')}${sheetRow('y', 'Send', '', 'go')}`,
    { n: closeSheet, y: button => send(kind, panel.querySelector('textarea').value, button) },
  );
}
/** Opens the sheet with the list. */
export function reportTrouble() {
  const pick = ([kind, title]) => [kind, button => (people.on() ? askForWords(kind, title) : send(kind, '', button))];
  openSheet(
    `<h2 class="ask2">What’s wrong?</h2>${people.on() ? '' : '<p>We also get your version, screen size and browser.</p>'}${WRONG.map(([kind, title]) => sheetRow(kind, title)).join('')}${sheetRow('n', 'Never mind', '', 'quiet')}`,
    { n: closeSheet, ...Object.fromEntries(WRONG.map(pick)) },
  );
}
