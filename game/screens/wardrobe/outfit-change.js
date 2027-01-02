// Another outfit on the page that is open. Everything but her picture changes at once. The picture, too: the small one when the sharp one is not there yet.
// The old outfit only stays while neither is.
import { cards } from '../../state/collection/collection.js';
import { inkColor } from '../../ui/app-element.js';
import { feel } from '../../ui/touch-feel.js';
import { fitText, titleStretches, makeRoomForNote } from '../../ui/text-fit.js';
import { colorAround } from '../../ui/show-screen.js';
import { moves } from '../../ui/motion-slot.js';
import { offerOf } from './outfit-offer.js';
import { cardButton } from './outfit-page-parts.js';
import { makeRoomFor, sharpPicture, smallPicture } from './outfit-pictures.js';

function actButton(open, [label, run, cls = '', ahead]) {
  const button = document.createElement('button');
  button.textContent = label;
  button.className = cls;
  button.onclick = () => {
    feel('light', 1);
    run(open);
  };
  ahead?.(button);
  return button;
}

/** The words, the ink and the buttons. */
function changeWords(open, offer, oldId) {
  const { page, heads } = open,
    { id } = offer.outfit,
    word = page.querySelector('.fit'),
    title = page.querySelector('.slab b'),
    note = page.querySelector('.slab i'),
    acts = page.querySelector('.acts');
  // reads first: a look at a box after the ink and the words have changed is one more layout
  const box = [word.clientWidth, word.clientHeight],
    [stretch] = titleStretches(title, [offer.title]);
  if (box[0]) heads.center(id, true);
  heads.mark(oldId, id);
  page.style.setProperty('--ink', inkColor(offer.ink));
  page.classList.toggle('try', !offer.isHers);
  colorAround(offer.ink);
  note.textContent = offer.note;
  title.textContent = offer.title;
  title.style.fontStretch = stretch;
  fitText(word, offer.outfit.name, box);
  acts.replaceChildren(...offer.acts.map(act => actButton(open, act)));
  page.style.setProperty('--an', offer.acts.length);
  makeRoomForNote(page);
}

/** Over when one of the two can be drawn, or when neither ever will. */
const oneOf = (sharp, small) =>
  new Promise(done => {
    for (const { wait } of [sharp, small]) wait.then(canBeDrawn => canBeDrawn && done());
    Promise.all([sharp.wait, small.wait]).then(done);
  });

/** Her new picture in place of the old one. Gives its element. */
function changePicture(open, outfit, sharp, small) {
  const { page } = open,
    old = page.querySelector('.pep'),
    pepper = document.createElement('span');
  pepper.className = 'pep now';
  pepper.dataset.pep = '';
  if (small.isReady) pepper.append(small.image);
  if (sharp.isReady || !small.isReady) pepper.append(sharp.image);
  old.replaceWith(pepper);
  old.replaceChildren();
  if (moves.on) moves.dress(pepper, outfit.id);
  page.querySelectorAll('.spot2').forEach(ring => ring.remove());
  page.querySelector('.mini')?.remove();
  pepper.insertAdjacentHTML('afterend', cardButton(outfit));
  open.wireCardButton();
  return pepper;
}

/** open: the page, see outfit-page.js */
export async function changeOutfit(open, id) {
  const oldId = open.id;
  if (id === oldId) return;
  open.heads.fill();
  const turn = ++open.turn,
    isMine = () => turn === open.turn;
  open.readAhead.stop();
  const offer = offerOf(id),
    small = smallPicture(id, true);
  makeRoomFor(id);
  const sharp = sharpPicture(id, true);
  open.readAhead.noteWay(id);
  open.id = id;
  cards.look(id);
  feel('selection', 1);
  open.prepareLight();
  changeWords(open, offer, oldId);
  if (!sharp.isReady && !small.isReady) await oneOf(sharp, small);
  if (!isMine() || !open.page.isConnected) return;
  const pepper = changePicture(open, offer.outfit, sharp, small);
  open.bringToLife();
  if (!(await sharp.wait) || !isMine()) return;
  if (sharp.image.parentNode !== pepper) small.image.after(sharp.image);
  await sharp.image.decode().catch(() => {});
  // the small one leaves when the sharp one covers it
  requestAnimationFrame(() => {
    if (!isMine()) return;
    small.image.remove();
    pepper.dataset.sharp = '';
    open.readAhead.start();
  });
}
