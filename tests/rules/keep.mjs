// Nothing a player has may get lost on the way from the old game to the new one, or between two copies of it.
import { mergeAccount as absorb } from '../../game/state/collection/purse-sync.js';
import {
  doStep as act,
  startJar as begin,
  emptyPurse as freshPurse,
  openPack as open,
  purseOf as purse,
} from '../../game/state/collection/saved-purse.js';
import { packSteps } from '../../game/rules/packs/pack-log.js';
import { LIST } from '../../game/rules/piece-catalog.js';
let bad = 0;
const ok = (n, c, x) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : (x ?? ''));
};
const save = more => ({
    stars: {},
    daily: {},
    late: {},
    endless: { won: 0 },
    rushed: 0,
    cards: { seed: '', from: -1, keys: '', log: '' },
    ...freshPurse(),
    ...more,
  }),
  stars = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [i, 3]));
{
  const old = { stars, daily: {}, late: {}, won: 4, rushed: 10 },
    s = save();
  begin(s);
  const at0 = purse(s, LIST).treats;
  absorb(s, old);
  ok(
    'an account from before the packs brings its treats to an empty phone',
    purse(s, LIST).treats >= 900,
    purse(s, LIST).treats,
  );
  const t = purse(s, LIST).treats;
  absorb(s, old);
  ok('and only once', purse(s, LIST).treats === t && at0 < 20);
  const full = save({ stars, endless: { won: 4 }, rushed: 50 });
  begin(full);
  const f = purse(full, LIST).treats;
  absorb(full, old);
  ok('a phone that had more keeps it', purse(full, LIST).treats === f);
  absorb(full, {});
  absorb(full, null);
  ok('an empty account takes nothing', purse(full, LIST).treats === f);
}
{
  const s = save({ stars });
  begin(s);
  s.packs.seed = '0123456789abcdef';
  for (let i = 0; i < 8; i++) open(s, LIST, 'snowed', false);
  const n = Object.keys(purse(s, LIST).own).length;
  ok('eight packs', packSteps(s.packs.log).length === 8 && n > 8);
  s.jar.was = 40;
  s.packs.free = 3;
  const r = open(s, LIST, 'classic', true),
    own = purse(s, LIST).own;
  ok('a pack after a gap is really owned', r && r.got.every(g => own[g.item.id]), s.packs.log);
}
console.log('keep:', bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
