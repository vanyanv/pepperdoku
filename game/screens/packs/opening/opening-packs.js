// How each pack opens: its weather and its dark. And what the opening has to know about a card.
import { cardScene, isLayered, layeredSheet, outfitScene, sheetsOf, stageScene } from '../../../art.js';
import { glColorOf } from '../../../lib/colors.js';

/** From this page back to the game's own, from where the addresses in art.js count */
export const HOME = '../../../';

/**
 * In the order of PACKS in rules/packs/, which has a place for the family, too. file: the name of its picture, ink and deep: its colors, shapes and colors: what flies when something happens,
 * falling: what comes down all the time, or goes up where the speed is below 0. All shapes are in flying-shape-sheet.js. place: where it is in this list.
 * opens: 'strike' for the one that lightning opens (struck-pack.js), 'launch' for the one that flies (launched-pack.js), all others are torn (pack-steps.js). world: where its Pepper sleeps, see woken-world.js
 */
export const PACK_LOOKS = [
  {
    name: 'Snowed In',
    file: 'snow',
    ink: '#4f7dff',
    deep: '#0b1230',
    shapes: ['flake', 'dot', 'spark'],
    colors: ['#ffffff', '#bfeaff'].map(glColorOf),
    falling: { shape: 'flake', perSecond: 9, speed: 52, size: 15, sway: 22 },
  },
  {
    name: 'Christmas',
    file: 'xmas',
    ink: '#ff5a36',
    deep: '#240a0c',
    shapes: ['spark', 'star', 'flake'],
    colors: ['#ffd14d', '#ffffff', '#59cc73'].map(glColorOf),
    falling: { shape: 'flake', perSecond: 5, speed: 46, size: 13, sway: 18 },
  },
  {
    name: 'The Day After',
    file: 'after',
    ink: '#ff8cbe',
    deep: '#260a1e',
    shapes: ['solid', 'curl', 'spark'],
    colors: ['#ff5a36', '#4f7dff', '#ffbe14', '#2fbf6b', '#ffffff'].map(glColorOf),
    falling: { shape: 'solid', perSecond: 5, speed: 85, size: 9, sway: 30 },
  },
  {
    name: 'Classic',
    file: 'classic',
    ink: '#2fbf6b',
    deep: '#07231a',
    shapes: ['paw', 'spark'],
    colors: ['#ffffff', '#ffd973', '#b3ffd9'].map(glColorOf),
    falling: { shape: 'dot', perSecond: 5, speed: -16, size: 12, sway: 12 },
  },
  {
    name: 'Deluxe',
    file: 'deluxe',
    ink: '#ffbe14',
    deep: '#241604',
    shapes: ['spark', 'dot', 'star'],
    colors: ['#ffd14d', '#fff2b3'].map(glColorOf),
    falling: { shape: 'spark', perSecond: 5, speed: -14, size: 16, sway: 8 },
  },
  {
    name: 'World Tour',
    file: 'tour',
    ink: '#35c3d8',
    deep: '#06202a',
    shapes: ['spark', 'heart', 'flake'],
    colors: ['#ff8c73', '#59d9cc', '#ffe680'].map(glColorOf),
    falling: { shape: 'dot', perSecond: 5, speed: -20, size: 13, sway: 16 },
  },
  {
    name: 'Make Believe',
    file: 'dream',
    ink: '#a06bff',
    deep: '#150a30',
    shapes: ['spark', 'star', 'dot'],
    colors: ['#ffe680', '#cc99ff', '#ffffff'].map(glColorOf),
    falling: { shape: 'spark', perSecond: 7, speed: -10, size: 15, sway: 10 },
  },
  {
    name: 'Nine Lives',
    file: 'nine',
    ink: '#2e210c',
    deep: '#070504',
    shapes: ['spark', 'dot', 'star'],
    colors: ['#ffd14d', '#fff2b3', '#dcec3a'].map(glColorOf),
    falling: { shape: 'dot', perSecond: 4, speed: -12, size: 9, sway: 14 },
  },
  {
    name: 'The Sin Pack',
    file: 'sin',
    ink: '#4d0c12',
    deep: '#0c0304',
    shapes: ['coin', 'spark', 'heart'],
    colors: ['#ffd14d', '#ff3b3b', '#ff9a6b'].map(glColorOf),
    falling: { shape: 'coin', perSecond: 4, speed: 84, size: 34, sway: 10 },
  },
  { name: 'Family', file: 'family' }, // never opened
  {
    name: 'Cat Gods',
    file: 'gods',
    ink: '#4a3690',
    deep: '#0d0820',
    shapes: ['spark', 'star', 'dot'],
    colors: ['#fff6c8', '#c8f04a', '#ffd98a'].map(glColorOf),
    falling: { shape: 'spark', perSecond: 6, speed: -16, size: 15, sway: 12 },
    opens: 'strike',
    world: 'gods',
  },
  {
    name: 'Far From Dinner',
    file: 'far',
    ink: '#12484c',
    deep: '#04161a',
    shapes: ['spark', 'dot', 'star'],
    colors: ['#ffe2a8', '#ff7a2a', '#c8f04a'].map(glColorOf),
    falling: { shape: 'spark', perSecond: 5, speed: -12, size: 13, sway: 8 },
    opens: 'launch',
    world: 'far',
  },
].map((look, place) => ({ ...look, place }));

const GLOWS = ['#dfe8ff', '#5b8bff', '#ff6a3c', '#3dff8f', '#ffd02e', '#a878ff', '#7df0ff', '#ff86c8', '#ffffff'];
/** The color of a card's light, by its rung, see RUNGS in rules/packs/ */
export const glowOf = card => GLOWS[card.rung];

const OUTFIT = 7, // the rarity that stands for an outfit, and how rare each of them is then
  OUTFIT_RARITIES = [0, 1, 2, 4, 8, 9];
/** 0 to 9: how rare it is, also for an outfit */
export const rarityOf = card => (card.r === OUTFIT ? OUTFIT_RARITIES[card.o] : card.r);

/** Good enough for the dark */
export const isGreat = card => card.r > 1;

/** Both have a line of their own under their card. */
export const PARENTS = { lizzy: 'Pepper’s mom', jack: 'Pepper’s dad' };

/** The card that plays a tune */
export const TRUMPET = 'trumpet';

/** The picture behind a rare card: the room it was painted in. The cards of the two packs that were printed ahead keep theirs beside the card. */
export function roomOf(card) {
  if (card.r === OUTFIT) {
    const outfit = card.id.slice(2);
    if (card.world) return HOME + outfitScene(outfit);
    return /^f_(w9|sin|cg|ff)_/.test(card.id) ? HOME + stageScene(outfit) : '';
  }
  if (isLayered(card.id)) return HOME + layeredSheet(card.id, 'sky');
  const sheet = sheetsOf(card.id);
  return HOME + (sheet ? sheet(card.id, 'bg') : cardScene(card.id));
}
