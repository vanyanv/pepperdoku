// The letter an update brings. Every line opens what it is about, and only what is true for this player is in it: nobody reads about packs they didn't get.
import { STORAGE } from '../../config.js';
import { NEWS } from '../../data/news-list.js';
import { writeText } from '../../lib/storage.js';
import { openNews } from '../../parts/open-news.js';
import { pageHead } from '../../parts/page-head.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { items, read, unread, wordsOf } from '../../state/news-read.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen, goHome, setBack } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { onEach } from '../../ui/buttons.js';
import { toast } from '../../ui/toast.js';
import { onShow } from '../../ui/show-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { whatYouHave } from '../../parts/join.js';
import { tour } from './tour.js';

/** The newest version with a letter. Smaller ones since then only show up under News. */
export const LETTER = NEWS.find(version => version.letter);
/** A version since then that shows itself with a screen of its own. */
export const TEASER = NEWS.slice(0, NEWS.indexOf(LETTER)).find(version => version.tease);

const isTour = item => item.open[0] === 'tour';
const row = item => {
  const { name, text } = wordsOf(item);
  return `<button class="line two2"><span>${name}<small>${isTour(item) ? `${whatYouHave()} came along.` : text}</small></span></button>`;
};
/** The letter tells of the version it came with and of the one that shows itself. What is older counts as read, too. */
const readLetter = () => read(...NEWS.slice(NEWS.indexOf(LETTER)), ...(TEASER ? [TEASER] : []));
function showMe() {
  readLetter();
  if (LETTER.letter.open) openNews(LETTER.letter);
  else tour();
}
/** Only on this device: the dot on News stays, but the letter doesn't jump out again. */
function later() {
  writeText(STORAGE.letterLater, LETTER.v);
  goHome(0);
  if (unread().some(version => version.letter)) toast('The letter waits in the Menu, under News.');
}

let freePacks = -1, // those the open letter speaks of
  cameFrom = '';
onShow((id, was) => {
  if (id === 'update') cameFrom = was;
}); // the back button leads there

VIEW.update = () => {
  const lines = [...items(LETTER), ...(TEASER ? items(TEASER) : [])];
  freePacks = cards.free;
  return {
    ink: 'tomato',
    cls: 'sign letter',
    title: LETTER.letter.title,
    note: LETTER.letter.note || 'Shall I show you round? It’s quick.',
    back: null,
    body: `<div class="list plain">${pageHead('New!', pepperInPose('mail', 92, -34, 50), 'tomato')}${lines.map(row).join('')}<p class="fine">Love, Pepper</p></div>`,
    acts: [
      ['Show me', showMe, 'go'],
      ['Later', later],
    ],
    wire: screen => {
      setBack('update', () => (cameFrom === 'news' ? openScreen('news') : later()));
      onEach(screen, '.line', (_, i) => {
        readLetter();
        if (isTour(lines[i])) tour();
        else openNews(lines[i]);
      });
    },
  };
};
// The packs come from the server a moment after the start. A letter that is open already gets the line then, and the lines keep their place.
for (const event of ['people', 'cards', 'saved'])
  E.on(event, () => {
    if (currentScreen.id !== 'update' || freePacks === cards.free || !$('#sheet').hidden) return;
    const { scrollTop } = $('#update .list');
    openScreen('update');
    $('#update .list').scrollTop = scrollTop;
  });
