// Goes through the log of a player's packs, step by step, and finds out what they own and where it came from.
import { asObject } from '../../../game/lib/checked-values.js';
import { utcDay } from '../../../game/lib/dates.js';
import { emptyBook } from '../../../game/rules/packs/book.js';
import { giftStep, isPackStep, packSteps } from '../../../game/rules/packs/pack-log.js';
import { takeStep } from '../../../game/rules/packs/replay.js';
import { inChristmasSeason, isFestivePack, lastPlace } from './christmas.js';
import { logText } from './merge-saves.js';
import { mostOpened, packSeed } from './seeds.js';

/** box: chests() of the same server. p: a player, as read() in books.js gives them. */
export function replays({ now, list, box }) {
  const byId = new Map(list.map(t => [t.id, t]));
  /** What the steps are followed with. old: the book of old chests. had: what was in it. C: the rules for takeStep(). */
  const terms = p => {
    const old = box.shown(p, Infinity);
    return {
      old,
      C: { list, seed: '', from: 0, keys: k => packSeed(p, k), most: Infinity, free: Infinity },
      had: [...Object.keys(old.own), ...Object.keys(old.shiny)],
    };
  };
  /** Follows a log as far as it can be, and tells where each thing came from. Treats are not looked at: whatever was opened stays. */
  function follow(p, log) {
    const { C, had } = terms(p),
      b = emptyBook(had),
      how = new Map(had.map(id => [id, 'chest'])),
      most = mostOpened({ at: p.since, levels: p.levels }, now()),
      done = [];
    for (const s of packSteps(log)) {
      if (isPackStep(s) && b.packs >= most) break;
      const r = takeStep(b, C, s);
      if (!r) break;
      done.push(s);
      for (const t of r.got ? r.got.map(g => g.item) : [r.made || r.given])
        if (!how.has(t.id)) how.set(t.id, r.got ? 'pack' : r.given ? 'gift' : s[0] === '+' ? 'made' : 'stars');
    }
    return { b, how, log: done.join('') };
  }
  /** What the book has to say now: with the packs of a phone from before the server opened them, and with what was given. said: { log, of } from the phone. */
  function settle(p, said) {
    if (!list.length || !p.luck) return { log: p.log ?? null, changed: false };
    const plain = l => l.split('=')[0],
      mine = plain(logText(asObject(p.save.packs).log)),
      theirs = said && (!said.of || (p.luck && said.of === packSeed(p, 0))) ? logText(said.log) : '';
    let log = p.log ?? mine;
    if (theirs.startsWith(log)) log += plain(theirs.slice(log.length));
    else if (p.log == null && packSteps(plain(theirs)).length > packSteps(log).length) log = plain(theirs);
    const gifts = p.gifts || [];
    if (log === (p.log ?? '') && !gifts.length) return { log, changed: false };
    for (const g of gifts) if (byId.has(g.item)) log += giftStep(list, byId.get(g.item));
    const f = follow(p, log);
    return {
      log: f.log,
      f,
      gifts: gifts.filter(g => byId.has(g.item)).map(g => g.id),
      changed: f.log !== (p.log ?? ''),
    };
  }
  /** The rows for the table owned. only: a set, when just some of them are needed. */
  const things = ({ b, how }, only) =>
    Object.entries(b.own)
      .filter(([id]) => !only || only.has(id))
      .map(([item, n]) => ({ item, n, how: how.get(item) || 'pack' }));
  /** The place of the last pack that is only sold for a while, as long as those are sold. */
  const snowIn = log => (inChristmasSeason(utcDay(now())) ? lastPlace(packSteps(log), isFestivePack) : 0);
  return { terms, follow, settle, things, snowIn };
}
