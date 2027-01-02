// A picture of the player to share or to save: Pepper in her outfit, the title and the numbers.
import { counted, formatNumber } from '../../lib/numbers.js';
import { outfitOrPlain } from '../../parts/open-player.js';
import { postcard } from '../../parts/share-picture.js';
import { native } from '../../platform/iphone.js';
import { TITLES } from '../../rules/ranks.js';
import { E } from '../../state/game.js';
import { isOff } from '../../ui/press-button.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen } from '../../ui/open-screen.js';
import { onShow } from '../../ui/show-screen.js';
import { makeRoomForNote } from '../../ui/text-fit.js';
import { settled } from '../../ui/settled.js';
import { ownPlayer } from './own-player.js';
import { pageSwitch, setSwitch } from './page-pieces.js';

const NOTE = 'You choose who gets it.';

let pictureUrl = '';
function letGoOfPicture() {
  if (pictureUrl) URL.revokeObjectURL(pictureUrl);
  pictureUrl = '';
}
onShow((id, was) => {
  if (was === 'poster') letGoOfPicture();
});
const save = () => Object.assign(document.createElement('a'), { href: pictureUrl, download: 'pepperdoku.jpg' }).click();

function setOff(button, isNowOff) {
  if (isNowOff) button?.setAttribute('aria-disabled', 'true');
  else button?.removeAttribute('aria-disabled');
}
function changeNote(page, text) {
  const note = page.querySelector('.slab i');
  if (note.textContent === text) return;
  note.textContent = text;
  makeRoomForNote(page);
}

/** Draws the picture on the open page. Gives draw(withName), and card(): what there is to share. */
function createPosterDrawer(page, player) {
  const title = TITLES[player.title].name,
    outfit = outfitOrPlain(player.wear),
    facts = `${counted(player.levels, 'level')}, ${formatNumber(player.perfect)} perfect, ${counted(player.cards, 'card')}`,
    image = page.querySelector('.pf-pic img'),
    [shareButton, saveButton] = page.querySelectorAll('.acts button');
  let card = null,
    turn = 0;
  async function draw(withName) {
    const mine = ++turn,
      isMine = () => mine === turn && image.isConnected,
      name = withName ? E.S.me.name : 'Pepper';
    // the old picture goes at once, or somebody could still save it with the nickname they have just switched off
    letGoOfPicture();
    image.removeAttribute('src');
    image.alt = 'Pepper is posing…';
    setOff(shareButton, true);
    setOff(saveButton, true);
    await settled();
    if (!isMine()) return;
    card = postcard({ ink: outfit.ink, big: name, title, by: facts });
    const picture = await card.picture();
    if (!isMine()) return;
    setOff(shareButton, false);
    if (!picture) {
      image.alt = 'The picture didn’t come.';
      feel('error', 1);
      changeNote(page, 'The picture didn’t come. You can still share the words.');
      return;
    }
    changeNote(page, NOTE);
    pictureUrl = URL.createObjectURL(picture);
    image.src = pictureUrl;
    image.alt = `${name}: Pepper in ${player.wear === 'none' ? 'her own fur' : outfit.name}. ${title}. ${facts}.`;
    setOff(saveButton, false);
  }
  return { draw, card: () => card };
}

/** The words that go with the picture. The last title is there only once. */
function wordsOf(player) {
  const title = TITLES[player.title].name,
    isTop = player.title === TITLES.length - 1;
  return `I’m ${isTop ? '' : 'a '}${title} in PepperDoku: ${counted(player.levels, 'level')} done, ${formatNumber(player.perfect)} of my boards perfect.`;
}

/** The view for go('poster'). */
export function playerPoster(back = () => openScreen('who')) {
  const player = ownPlayer(),
    hasName = !!E.S.me.name;
  let drawer = null;
  const shareAct = [
      'Share the picture',
      button => {
        if (!isOff(button)) drawer.card().send(wordsOf(player));
      },
      'go',
    ],
    saveAct = [
      'Save it',
      button => {
        if (!isOff(button) && pictureUrl) save();
      },
    ];
  return {
    ink: 'k',
    cls: 'pf',
    title: 'Show her off',
    back,
    note: NOTE,
    body: `<div class="pf-pic"><img alt="">${hasName ? pageSwitch(true, 'Show my nickname') : ''}</div>`,
    acts: native.app ? [shareAct] : [shareAct, saveAct],
    wire: page => {
      let withName = hasName;
      drawer = createPosterDrawer(page, player);
      drawer.draw(withName);
      onEach(page, '.pf-switch', button => {
        withName = !withName;
        setSwitch(button, withName);
        feel('selection', 1);
        drawer.draw(withName);
      });
    },
  };
}
