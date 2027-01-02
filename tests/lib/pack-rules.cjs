// The rules of the packs lie in a file for each matter, in game/rules/packs. Tests that play through a whole book want them in one object:
//   const K = await packRules(paths.files())      in Node
//   const K = await packRules(MODULES)            in a page, see browser.cjs
// The names are short ones from when it all was one file, which older copies of the game still have.

/** at: where the game's modules are. Runs in the page too, so it may use nothing from around it. */
async function packRules(at) {
  if (!at.packReplay) return import(at.packs);
  const [replay, log, dealing, prices, today, rarity, book] = await Promise.all(
    ['packReplay', 'packLog', 'packOldDealing', 'packPrices', 'packToday', 'packRarity', 'packBook'].map(
      name => import(at[name]),
    ),
  );
  return {
    ...log,
    ...dealing,
    ...prices,
    ...today,
    ...rarity,
    collection: replay.replayLog,
    step: replay.takeStep,
    packAt: replay.packOfStep,
    empty: book.emptyBook,
    isPack: log.isPackStep,
    packsIn: log.packsInLog,
    odds: dealing.oldOdds,
    oddsNow: today.oddsOfPack,
    stillDone: today.canStillBeDone,
    DRESSED: today.OUTFIT_ONE_IN,
    KIND: rarity.KIND_NAMES,
  };
}
module.exports = { packRules };
