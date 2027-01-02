// The sheet for adding a friend: the player's own link, or somebody's nickname.
import { isSignedIn } from '../state/account/is-signed-in.js';
import { people } from '../state/account/account.js';
import { E } from '../state/game.js';
import { isSecondTap } from '../ui/ask.js';
import { closeSheet, sheetRow, openSheet } from '../ui/sheet.js';
import { currentScreen } from '../ui/current-screen.js';
import { openScreen } from '../ui/open-screen.js';
import { toast } from '../ui/toast.js';
import { pressButton } from '../ui/press-button.js';
import { join } from './join.js';
import { postcard } from './share-picture.js';

/** The player's own link. Fetched when it isn't here yet. */
async function ownLink() {
  const link = people.known()?.link || (await people.pals())?.link;
  if (!link) throw Object.assign(new Error('Your link isn’t here yet. Try again in a moment.'), { told: true });
  return link;
}

async function copyLink() {
  const link = await ownLink();
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    toast('This browser didn’t let me copy it. Send my link shows it in full.', 4500);
    return;
  }
  toast('Copied. Paste it anywhere.');
}

async function changeLink() {
  await people.newLink();
  closeSheet();
  toast('You have a new link. The old one no longer works.', 4000);
}

const openInstead = (screen, ...rest) => {
  closeSheet();
  openScreen(screen, ...rest);
};

/** Opens the sheet. Whoever isn't signed in does that first. */
export function inviteFriend() {
  if (!isSignedIn()) {
    join(
      () => {
        openScreen('table');
        inviteFriend();
      },
      () => openScreen('table'),
    );
    return;
  }
  // phones only share right after a tap, so the link has to be here before "Send my link" is pressed
  if (!people.known()?.link) people.pals().catch(() => {});
  const from = currentScreen.id === 'home' ? 'asks' : currentScreen.id,
    picture = postcard({
      ink: 'cobalt',
      big: 'Meow!',
      title: E.S.me.name,
      by: 'wants to play PepperDoku with you',
    });
  const send = link =>
    picture.send(`Be my friend on PepperDoku, the puzzle where you find Pepper the napping cat! ${link}`);
  const panel = openSheet(
    `<h2 class="ask2">Add a friend</h2><p>Send your link. They ask, you say yes, and then you see each other’s scores.</p>${currentScreen.id === 'asks' ? '' : sheetRow('asks', 'Requests')}${sheetRow('new', 'New link', 'The old one stops working')}${sheetRow('name', 'Ask by nickname')}${sheetRow('copy', 'Copy my link')}${sheetRow('send', 'Send my link', '', 'go')}`,
    {
      send: button => {
        const link = people.known()?.link;
        if (link) send(link);
        else pressButton(button, async () => send(await ownLink()));
      },
      copy: button => pressButton(button, copyLink), // some apps keep a picture and lose the words, so the link can go alone
      name: () => openInstead('seek', () => openScreen(from)),
      asks: () => openInstead('asks', 'asks', () => openScreen(from)),
      new: button => {
        if (isSecondTap(button, 'Yes, change it', button.firstElementChild)) pressButton(button, changeLink);
      },
    },
  );
  picture.ahead(panel.querySelector('[data-a=send]'));
}
