// The time between a tap on Play and the board. Whoever taps something else meanwhile is never dragged back by a slow puzzle:
// every start and every quit takes a new ticket, and only the newest ticket may still open a board.

const SHOW_BUSY_AFTER = 250; // ms. What is quicker needs no notice

export function createBoardLoading(game) {
  const { emit, toast } = game.events;
  let ticket = 0;

  /** The player goes somewhere else. Answers the new ticket. */
  const moveOn = () => ++ticket;
  const isNewest = mine => mine === ticket;

  /** Does some work, and shows that the game is busy when it takes a while. */
  async function showBusy(mine, work) {
    let isShown = false;
    const timer = setTimeout(() => {
      if (isNewest(mine)) {
        isShown = true;
        emit('busy', true);
      }
    }, SHOW_BUSY_AFTER);
    const result = await work();
    clearTimeout(timer);
    if (isShown) emit('busy', false);
    return result;
  }

  /** Answers the level, or null if it failed or the player moved on. */
  async function load(getLevel) {
    const mine = moveOn();
    const level = await showBusy(mine, async () => {
      try {
        if (!(await game.levels.ready())) return null;
        const level = await getLevel();
        await game.help.ready();
        return level;
      } catch {
        return null;
      }
    });
    if (!isNewest(mine)) return null;
    if (!level) toast('The puzzles did not load. Check your connection and tap again.', 5000);
    return level;
  }

  return { moveOn, isNewest, newest: () => ticket, showBusy, load };
}
