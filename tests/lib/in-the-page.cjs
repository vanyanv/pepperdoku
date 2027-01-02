// Functions that run inside the page: page.evaluate(boot). They see nothing of this file, only window.

/** Puts the engine (E) and the screens (ui) the page itself uses on window, once the board is loaded, too. */
const boot = async () => {
  window.E = (await import(MODULES.engine)).E;
  window.ui = await import(MODULES.ui);
  await ui.lazy('play');
  await E.ready();
};

/** The first level from `from` on with a board of n by n, or -1. */
const sized = async ([n, from]) => {
  for (let i = from; i < from + 900; i++) {
    if (E.levelInfo(i).n === undefined) {
      E.play(i);
      await new Promise(resolve => setTimeout(resolve, 400));
      E.quit();
    }
    if (E.levelInfo(i).n === n) return i;
  }
  return -1;
};

/** Whether the screen in front has arrived: nothing moves it or anything in it any more. What never ends, like the rays, doesn't count. */
const arrived = () =>
  !document.getAnimations().some(animation => {
    const on = animation.effect?.target,
      screen = pd.ui.cur;
    return (
      animation.playState === 'running' &&
      animation.effect.getComputedTiming().endTime < 5000 &&
      on &&
      (on.contains(screen) || on.parentElement === screen)
    );
  });

module.exports = { boot, sized, arrived };
