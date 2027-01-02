// The levels: where they come from, and what is known about each. The first 200 and the old dailies are in one file, the others in packs of 500.

const PACK_COUNT = 30; // data/levels/0.json to 29.json
const PACK_SIZE = 500;
const AHEAD = 60; // so many levels before a pack is needed it is fetched, so playing offline carries on
const NO_ANSWER = 12000; // ms until a connection that says nothing is given up

const patience = () => (globalThis.AbortSignal?.timeout ? { signal: AbortSignal.timeout(NO_ANSWER) } : {});
async function getJson(url) {
  const response = await fetch(url, patience());
  if (!response.ok) throw new Error(url);
  return response.json();
}

/** Levels in packs are one text: the patches of every square, then the answer. */
const sizeOf = packed => Math.floor(Math.sqrt(packed.length));
const patchesOf = (packed, n) => packed.slice(0, n * n);
const answerOf = (packed, n) => packed.slice(n * n);

export function createLevels(game) {
  let first = null; // { journey, daily } once the first file is here
  let loading = null;
  const asked = new Map(); // pack number -> promise
  const here = new Map(); // pack number -> its levels

  /** Fetches the first file. true when it is here. */
  const ready = () =>
    first
      ? Promise.resolve(true)
      : (loading ??= getJson('data/levels.json')
          .then(file => {
            first = file;
            return true;
          })
          .catch(() => false)
          .finally(() => {
            loading = null;
          }));

  const total = () => (first ? first.journey.length + PACK_COUNT * PACK_SIZE : 0);
  const packOf = i => Math.floor((i - first.journey.length) / PACK_SIZE);
  const placeInPack = i => (i - first.journey.length) % PACK_SIZE;
  const packedLevel = i => here.get(packOf(i))?.[placeInPack(i)];
  /** After the last one come new ones, made on the spot and the same for everybody. */
  const sizePastTheEnd = i => 9 + (i % 2);

  function fetchPack(number) {
    if (!asked.has(number))
      asked.set(
        number,
        getJson('data/levels/' + number + '.json')
          .then(levels => {
            here.set(number, levels);
            return levels;
          })
          .catch(error => {
            asked.delete(number);
            throw error;
          }),
      );
    return asked.get(number);
  }

  /** The board of a level, fetched when it isn't here. ready() has to have answered true before. */
  async function levelAt(i) {
    if (i >= total()) return game.boardMaker.makeBoard({ n: sizePastTheEnd(i), tier: 4, seed: 'journey' + i });
    const next = packOf(i + AHEAD);
    if (next >= 0 && next < PACK_COUNT) fetchPack(next).catch(() => {});
    if (i < first.journey.length) return first.journey[i];
    const packed = (await fetchPack(packOf(i)))[placeInPack(i)];
    const n = sizeOf(packed);
    return { n, r: patchesOf(packed, n), s: answerOf(packed, n), t: 4 };
  }

  /** The board of a level, or of today's daily ('d'), when it is already here, so the screen can be laid out ahead. */
  function peek(i = game.progress.lvl) {
    if (first && i === 'd') return game.daily.peekToday();
    if (!first || i >= total()) return null;
    if (i < first.journey.length) return first.journey[i] || null;
    const packed = packedLevel(i);
    if (!packed) return null;
    const n = sizeOf(packed);
    return { n, r: patchesOf(packed, n) };
  }

  /** Fetches what the next level needs, when that isn't here yet, and calls back when it came. */
  function fetchNext(whenHere) {
    const { lvl } = game.progress;
    if (lvl >= total() || peek()) return;
    levelAt(lvl).then(
      () => {
        if (peek()) whenHere();
      },
      () => {},
    );
  }

  /** The size of a level, undefined until its pack has been fetched. */
  function sizeOfLevel(i) {
    if (!first) return undefined;
    if (i < first.journey.length) return first.journey[i]?.n;
    if (i >= total()) return sizePastTheEnd(i);
    const packed = packedLevel(i);
    return packed && sizeOf(packed);
  }

  /** What is known about a level right now. */
  const infoOf = i => ({
    n: sizeOfLevel(i),
    open: i <= game.progress.lvl,
    stars: Math.min(3, game.progress.stars[i] || 0),
    best: game.progress.best[i] ?? null,
  });

  return {
    ready,
    isReady: () => !!first,
    total,
    levelAt,
    peek,
    fetchNext,
    infoOf,
    /** The dailies from before the server dealt them. */
    oldDailies: () => first.daily,
  };
}
