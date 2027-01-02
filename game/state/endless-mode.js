// Endless: a new board of any size, as often as somebody likes. Its size and kind of clue are progress.endless.n and .tier.
const newSeed = () => Math.floor(Math.random() * 1e9) + 1;

export function createEndless(game) {
  // A board made before it is asked for, while the player still picks: a big one takes a slow phone a few seconds. { wish, seed, board: a promise }
  let early = null;

  const wish = () => `${game.progress.endless.n} ${game.progress.endless.tier}`;
  const make = seed => {
    const { n, tier } = game.progress.endless;
    return game.boardMaker.makeBoard({ n, tier, seed });
  };

  async function makeEarly() {
    if (early?.wish === wish()) return;
    const mine = (early = { wish: wish(), seed: newSeed(), board: null });
    mine.board = game.levels
      .ready()
      .then(isHere => (isHere && early === mine ? make(mine.seed) : null))
      .catch(() => null);
    if (!(await mine.board) && early === mine) early = null;
  }

  /** isNew: a new board, also when one is waiting. */
  async function play(isNew) {
    if (!isNew) {
      if (!game.boards.settle()) return false;
      const waiting = game.progress.cur.e;
      if (waiting?.lv?.r) {
        const ticket = game.loading.moveOn();
        if (!game.help.isReady()) {
          await game.loading.showBusy(ticket, game.help.ready);
          if (!game.loading.isNewest(ticket)) return false;
        }
        return game.boards.start('e', waiting.id, waiting.lv, game.boards.keptIn('e', waiting.id, waiting.lv));
      }
    }
    const { tier } = game.progress.endless,
      ready = early?.wish === wish() ? early : null;
    early = null;
    const seed = ready?.seed || newSeed();
    const board = await game.loading.load(async () => (await ready?.board) || make(seed));
    return !!board && game.boards.settle() && game.boards.start('e', seed, { ...board, tier }); // tier: as it was asked for, which the page of Endless compares
  }

  return { makeEarly, play };
}
