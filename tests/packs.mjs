// The rules for five-card packs, without a browser: node tests/packs.mjs
import { newSeed } from '../game/cards.js';
import { KIND, MAKING, PACKS, REPEAT, STARS, collection, earnedIn, freePacks, inSeason, joinJars, makingStep, newJar, odds, openStep, packSteps, packsIn, pay, starStep, step, tidyJar } from '../game/packs.js';
import { madeUp } from './packs-list.mjs';
import { LIST } from '../game/data.js';
import { createHash } from 'node:crypto';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x)); }, J = JSON.stringify, near = (a, b, by) => Math.abs(a - b) <= b * by;
const list = madeUp(), S = '0123456789abcdef', day = n => new Date(Date.UTC(2027, 1, n)).toISOString().slice(0, 10), of = (k, p) => list.find(t => t.kind === k && (p === undefined || t.pack === p));
ok('the made-up list has as many of everything as the real one', PACKS.every((_, p) => Array.from({ length: 16 }, (_, k) => k).every(k => list.filter(t => t.pack === p && t.kind === k).length === LIST.filter(t => t.pack === p && t.kind === k).length)));

// What players own is worked out from places in this list, so nothing that is out may ever move, change its kind or go. New things only go at the end:
// then add a line here with the new length. If the check fails, put the list back. Don't change the number.
for (const [n, is] of [[200, '0fe7f8c53cf890c5']]) ok(`the first ${n} things in the real list are where they were`, createHash('sha256').update(LIST.slice(0, n).map(t => [t.id, t.pack, t.kind].join()).join(';')).digest('hex').slice(0, 16) === is);
ok('a log has room for 1,296 places, two characters each: before the list gets longer, the steps need a third', LIST.length <= 1296 && new Set(LIST.map(t => t.id)).size === LIST.length);

// treats
{ const j = newJar(); ok('the daily pays one pack', pay(j, day(1), 'daily') === 15); ok('and only once a day', pay(j, day(1), 'daily') === 0);
  const more = [3, 5, 6, 9, 12].map(d => pay(j, day(d), 'daily')); ok('missed days do not matter', more.every(n => n === 15), more); ok('the seventh pays a Deluxe pack on top', pay(j, day(20), 'daily') === 75); ok('it adds up', earnedIn(j) === 15 + 7 * 15 + 60); }
{ const j = newJar(0), got = Array.from({ length: 60 }, () => pay(j, day(1), 'level', 3)); ok('ten levels without a slip pay two, later ones one', got.slice(0, 10).every(n => n === 2) && got.slice(10, 50).every(n => n === 1), got); ok('sixty a day at most', got.slice(50).every(n => n === 0) && earnedIn(j) === 60); ok('the daily still pays then', pay(j, day(1), 'daily') === 15); ok('a new day starts over', pay(j, day(2), 'level', 3) === 2); }
{ const j = newJar(0); ok('a hard level pays five, however it went', pay(j, day(1), 'hard', 3) === 5 && pay(j, day(1), 'hard', 1) === 5); const l = Array.from({ length: 10 }, () => pay(j, day(1), 'level', 1)); ok('with a slip a level pays one, and nothing after the tenth', l.join('') === '1111111100', l); ok('one without still does', pay(j, day(1), 'level', 3) === 1); ok('hard ones and a Big quilt pay all day', pay(j, day(1), 'hard', 1) === 5 && pay(j, day(1), 'big', 1) === 12); for (let i = 0; i < 60; i++) pay(j, day(1), 'hard', 3); ok('but never more than 60 a day', j.days[day(1)][1] === 60); }
{ const j = newJar(0); ok('endless pays two, Rush one', pay(j, day(1), 'endless') === 2 && pay(j, day(1), 'rush') === 1); for (let i = 0; i < 40; i++) pay(j, day(1), 'endless'); ok('they share the sixty', earnedIn(j) === 60 && pay(j, day(1), 'level', 3) === 0); ok('a level never pays nothing for being hard', pay(j, day(2), 'level', 0) === 1); }
{ const t = tidyJar({ was: 900, days: { [day(1)]: [5, 999, 7], [day(2)]: [2, 4, 1], '2027-02-31': [1, 1, 1], '2026-01-01': [1, 9, 1], [day(9)]: [1, 1, 1], x: 5 } }, { was: 300, from: day(1), to: day(5) }); ok('a changed jar is cut to what can be', J(t) === J({ was: 300, days: { [day(1)]: [5, 60, 0], [day(2)]: [2, 4, 1] } }), t); ok('junk is an empty jar', [null, 7, [], { days: [] }, { was: 'x', days: { a: 1 } }].every(x => earnedIn(tidyJar(x)) === 0)); }
{ const a = { was: 15, days: { [day(1)]: [4, 9, 0], [day(2)]: [1, 3, 1] } }, b = { was: 15, days: { [day(1)]: [2, 5, 1], [day(3)]: [1, 1, 0] } }; ok('two phones: the better of each day', J(joinJars(a, b)) === J({ was: 15, days: { [day(1)]: [4, 9, 1], [day(2)]: [1, 3, 1], [day(3)]: [1, 1, 0] } })); }

// packs
{ const say = (k, r) => 1 / odds(list, k).reduce((s, o) => s + o[r], 0), any = k => 1 / odds(list, k).reduce((s, o) => s + o.slice(10).reduce((a, b) => a + b, 0), 0);
  ok('every slot adds up', PACKS.every((_, k) => odds(list, k).every(o => near(o.reduce((a, b) => a + b, 0), 1, 1e-9) && o.every(p => p >= 0))));
  for (const [k, all, want] of [[4, 25, [70, 90, 140, 230, 420, 1250]], [0, 90, [200, 250, 0, 650, 1200, 0]], [2, 90, [135, 0, 260, 0, 0, 0]]]) ok(`outfits in "${PACKS[k].id}" are as rare as promised`, near(any(k), all, .03) && want.every((w, i) => w ? near(say(k, 10 + i), w, .05) : say(k, 10 + i) === Infinity), [any(k), ...want.map((_, i) => say(k, 10 + i))]); }
{ let short = 0, plain = 0, again = 0, wrong = 0, wait = 0, n = 0; const seen = KIND.map(() => 0);
  for (let s = 0; s < 150; s++) for (let k = 0; k < PACKS.length; k++) {
    const C = { list, seed: newSeed(), most: Infinity, free: 0 }, b = collection({ list, log: '' }); let log = '', dry = 0;
    for (let i = 0; i < 40; i++) { const before = { ...b.own }, r = step(b, C, openStep(PACKS[k].id)).got; log += openStep(PACKS[k].id); if (r.length !== 5 || r.some(g => g.item.pack !== k)) short++; if (!PACKS[k].low && r.every(g => !g.item.kind)) plain++; dry = r.some(g => g.item.kind === 4) ? 0 : dry + 1; if (PACKS[k].by && dry >= PACKS[k].by) wait++;
      if (r.reduce((n, g) => n + g.back, 0) !== Math.min(PACKS[k].price, r.reduce((n, g) => n + (g.fresh ? 0 : REPEAT[g.item.kind]), 0))) wrong++; // never more than the pack cost
      for (const g of r) { if (k === 4) { seen[g.item.kind]++; } if (g.fresh ? g.back : g.back > REPEAT[g.item.kind]) wrong++; if (!g.fresh && g.item.kind && list.some(t => t.pack === k && t.kind === g.item.kind && !b.own[t.id])) again++; } if (k === 4) n++; }
    if (J(collection({ list, seed: C.seed, log })) !== J(b)) wrong++;
  }
  ok('five from the right pack', !short, short); ok('a rare one or better in every normal pack', !plain, plain); ok('a legendary in time', !wait, wait); ok('no repeats of anything but regulars while some are missing', !again, again); ok('the log gives the same collection again', !wrong, wrong);
  ok('Deluxe packs really hold that many', near(n / seen.slice(10).reduce((a, b) => a + b), 25, .25) && near(seen[8] / n, .07, .2), seen); }
{ const b = collection({ list, seed: S, log: 'aaa', most: 45 }); ok('three packs for 45 treats, three stars', b.packs === 3 && b.stars === 3 && b.spent === 45); ok('no fourth without the treats', collection({ list, seed: S, log: 'aaaa', most: 59 - b.back }).packs === 3); ok('a Deluxe pack gives four stars', collection({ list, seed: S, log: 'e' }).stars === 4); }
{ const b = collection({ list, seed: S, log: 'A'.repeat(12), most: 0, free: 10 }); ok('ten free packs and not one more, with their stars', b.packs === 10 && b.free === 10 && b.stars === 10 && b.spent === 0, b.packs); ok('not for a Deluxe pack', collection({ list, seed: S, log: 'E', most: 999, free: 10 }).packs === 0); ok('a free pack holds what a paid one would', J(collection({ list, seed: S, log: 'A', free: 1 }).own) === J(collection({ list, seed: S, log: 'a' }).own)); }
{ for (const [k, n] of Object.entries(STARS)) { const t = of(+k), log = 'b'.repeat(n - 1), had = []; ok(`${KIND[k]}: ${n} stars`, !collection({ list, seed: S, log: log + starStep(list, t) }).own[t.id] && collection({ list, seed: S, log: log + 'b' + starStep(list, t) }).own[t.id] === 1); }
  ok('stars buy no ordinary cards', !collection({ list, seed: S, log: 'b'.repeat(300) + starStep(list, of(4, 6)) }).own[of(4, 6).id]);
  for (const [k, n] of Object.entries(MAKING)) { const t = of(+k), s = makingStep(list, t); ok(`${KIND[k]}: made for ${n} treats`, collection({ list, seed: S, log: s, most: n }).own[t.id] === 1 && !collection({ list, seed: S, log: s, most: n - 1 }).own[t.id] && collection({ list, seed: S, log: s + s, most: 9999 }).spent === n); }
  ok('Babies, megas and outfits cannot be made', [6, 9, 10, 15].every(k => !collection({ list, seed: S, log: makingStep(list, of(k)), most: 99999 }).own[of(k).id])); }
{ const t = of(0, 3); ok('a card from the old chests counts as found', collection({ list, seed: S, log: makingStep(list, t), most: 99, had: [t.id] }).spent === 0); }
// If this fails, packs that are already open would change. Find another way.
ok('the first cards never change', Object.keys(collection({ list, seed: S, log: 'ae' }).own).join() === 'p0k0n9,p0k0n7,p0k0n5,p0k0n1,p0k1n1,p4k2n3,p4k2n2,p4k2n0,p4k2n1', Object.keys(collection({ list, seed: S, log: 'ae' }).own));
{ const keys = ['1111111111111111', '2222222222222222'], K = { list, seed: S, from: 0, keys: keys.join(' ') }; ok('ten packs to a seed, and none without one', collection({ ...K, log: 'a'.repeat(25) }).packs === 20); ok('later seeds change nothing before them', J(collection({ ...K, log: 'a'.repeat(10) }).own) === J(collection({ ...K, keys: keys[0], log: 'a'.repeat(10) }).own)); }
ok('damaged logs', [undefined, 7, '!!', 'z', '+zz', '*', 'a'.repeat(600000)].every(log => collection({ list, seed: S, log }).packs === 0) && packSteps('aE+0a*zz').join() === 'a,E,+0a,*zz' && packsIn('aE+0a*zz') === 2);
ok('Christmas only at Christmas', inSeason(PACKS[1], '2027-12-01') && inSeason(PACKS[1], '2028-01-06') && !inSeason(PACKS[1], '2027-01-07') && inSeason(PACKS[0], '2027-07-01'));
ok('ten free packs until the end of January 1 in California', freePacks(Date.parse('2027-01-01T23:59:59-08:00')) === 10 && freePacks(Date.parse('2027-01-02T00:00:00-08:00')) === 0 && freePacks(NaN) === 0);
console.log(bad ? 'FAILED ' + bad : 'packs: all passed'); process.exit(bad ? 1 : 0);
