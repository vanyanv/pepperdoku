// The last step of signing up or in: everything is safe, and on with what it was for.
import { numberWord, plural } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { formStep } from '../../parts/form-step.js';
import { endJoin, joinGoal, whatYouHave } from '../../parts/join.js';
import { VIEW, openScreen, goHome, setBack } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { currentScreen } from '../../ui/current-screen.js';
import { feel } from '../../ui/touch-feel.js';
import { onShow } from '../../ui/show-screen.js';

let freePacksSaid = -1; // the free packs the open page speaks of. They come from the server a moment after signing in

const carryOn = () => {
  const next = joinGoal() || (() => goHome(0));
  endJoin();
  next();
};
/** The free packs come first. What joining was for happens anyway, without leaving that page. */
const openFreePacks = () => {
  const goal = joinGoal();
  endJoin();
  openScreen('gift');
  goal?.quiet?.();
};

/** isBack: somebody who had an account already. */
VIEW.hi = isBack => {
  const packs = cards.free;
  freePacksSaid = packs;
  const freePacks = packs ? ` ${numberWord(packs)} free ${plural(packs, 'pack')} from me, too.` : '';
  return {
    ink: isBack ? 'cobalt' : 'leaf',
    cls: 'sign',
    title: isBack ? 'All here' : 'All safe',
    note: `${whatYouHave()} ${isBack ? 'came back with you.' : 'will follow you to any phone.'}${freePacks}`,
    back: null,
    body: formStep(isBack ? 'Hi again' : `Hi, ${escapeHtml(E.S.me.name)}`, pepperInPose('party', 118, -30)),
    acts: [
      [joinGoal() ? 'Carry on' : 'Play', carryOn, 'go'],
      ...(packs ? [[`Free ${plural(packs, 'pack')}`, openFreePacks]] : []),
    ],
    wire: screen => {
      screen.dataset.back = isBack ? 1 : '';
      setBack('hi', carryOn);
    },
  };
};
onShow(id => {
  if (id === 'hi') feel('success', 1);
});
for (const event of ['people', 'saved'])
  E.on(event, () => {
    if (currentScreen.id === 'hi' && freePacksSaid !== cards.free) openScreen('hi', !!currentScreen.dataset.back);
  });
