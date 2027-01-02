// The secrets that packs and chests are made from. Every player has one (luck). The texts that are scrambled here decide what is in every pack
// that was ever opened or will be: changing one of them would give everybody other cards.
import { DAY_MS } from '../../../game/lib/dates.js';
import { PACKS_PER_SEED } from '../../../game/rules/dice.js';
import { hash } from '../lib/hash.js';

/** So many batches of seeds more than needed are handed out, so packs open without a connection. */
const AHEAD = 1;
/** How many chests or packs somebody can have opened at the very most, by what the server itself knows of them. Seeds for more than that are never handed out, whatever a log says. at: when it first saw the player.
 *  Repeats give so many treats back that somebody who plays every day opens up to 45 packs a day after a while. On the first day it goes up by the hour. */
export const mostOpened = ({ at, levels = 0 }, now) => {
  const days = Math.max(0, (now - at) / DAY_MS);
  return 2 * levels + (days < 1 ? Math.min(105, 30 + 10 * Math.ceil(days * 24)) : 60 + 45 * Math.ceil(days));
};
/** For how many batches a player gets the seeds. opened: how many packs or chests the phone says. */
export const batchesFor = (opened, p, now) =>
  Math.max(
    1,
    Math.min(Math.floor(opened / PACKS_PER_SEED) + 1 + AHEAD, Math.ceil(mostOpened(p, now) / PACKS_PER_SEED)),
  );
/** So many batches of a guest's packs stay as they are at sign-up: the ones already started. The rest is new, so nobody can pick an account by what is still to come. */
export const keptBatches = (opened, p, now) =>
  Math.min(Math.ceil(opened / PACKS_PER_SEED), Math.ceil(mostOpened(p, now) / PACKS_PER_SEED));
/** What a batch of ten packs is made from. */
export const packSeed = (p, k) =>
  hash(`pack:${p.kept == null || k < p.kept ? p.luck : `${p.luck}:${p.pid}`}:${k}`).slice(0, 16);
/** What a batch of ten chests is made from. k: its number, or 'first' for the book that the server began. */
export const chestSeed = (luck, k) => hash(`chest:${luck}:${k}`).slice(0, 16);
