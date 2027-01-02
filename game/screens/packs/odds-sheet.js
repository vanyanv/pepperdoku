// The sheet with the odds of a pack, worked out from the rules every time.
import { cards } from '../../state/collection/collection.js';
import { formatNumber } from '../../lib/numbers.js';
import { OUTFIT_WITHIN, RUNG } from '../../rules/packs/rarity.js';
import { GOLDEN_ONE_IN, LEGENDARY_WITHIN, OUTFIT_ONE_IN } from '../../rules/packs/todays-packs.js';
import { PACK_LOOKS } from '../../rules/piece-catalog.js';
import { rarityMarks } from '../../parts/card/card-face.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';

/** A chance in words: "1 in 12 packs", and for the frequent ones the fraction up to eighths that is nearest, "2 in 3 packs". */
function howOften(chance) {
  if (chance > 0.995) return 'Every pack';
  const oneIn = 1 / chance;
  if (oneIn >= 1.75) return `1 in ${formatNumber(Math.round(oneIn))} packs`;
  let best = [1, 2];
  for (let of = 2; of < 9; of++) {
    const packs = Math.round(chance * of),
      // a larger number has to be clearly nearer
      isNearer = Math.abs(packs / of - chance) < Math.abs(best[0] / best[1] - chance) - 0.012;
    if (packs < of && isNearer) best = [packs, of];
  }
  return `${best[0]} in ${best[1]} packs`;
}

const oddsRow = (rung, name, words) => `<tr><th scope="row">${rarityMarks(rung)}${name}</th><td>${words}</td></tr>`;
/** When something comes for sure. since: packs without it. within: it comes at the latest with so many. */
const atTheLatest = (since, within) =>
  within - since < 2 ? 'the next one, for sure' : `at the latest in ${within - since} packs`;

export function showOdds(pack) {
  const odds = cards.odds(pack),
    { name } = PACK_LOOKS[pack],
    isShort = odds.length < RUNG.OUTFIT, // it has nothing yet for some rung below the outfits
    hasLegendary = odds.some(({ rung }) => rung === RUNG.LEGENDARY),
    rows = odds.filter(({ rung }) => rung > RUNG.REGULAR).map(o => oddsRow(o.rung, o.name, howOften(o.chance)));
  rows.push(oddsRow(RUNG.OUTFIT, 'Outfit, on top', howOften(1 / OUTFIT_ONE_IN)));
  const intro = `Five cards. Three are regular, and these come in the other two. Every pack has the same chances${isShort ? `, and what ${name} doesn’t have yet counts for the kind below it` : ''}.`,
    legendary = hasLegendary
      ? `Your next legendary comes ${atTheLatest(cards.dull, LEGENDARY_WITHIN)}, your`
      : `${name} has no legendary yet, so yours waits for another pack. Your`,
    after = `${legendary} next outfit comes ${atTheLatest(cards.bare, OUTFIT_WITHIN)}. 1 pack in ${GOLDEN_ONE_IN} is golden: all five are full art or better. A pack brings the ones you’re missing first. Treats come from playing. They are never sold.`;
  openSheet(
    `<h2>In every pack</h2><p>${intro}</p><table class="odds">${rows.join('')}</table><p class="after">${after}</p>${sheetRow('ok', 'Got it', '', 'quiet')}`,
    { ok: closeSheet },
  );
}
