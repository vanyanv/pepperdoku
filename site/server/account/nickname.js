// Nicknames: which ones are allowed, and which ones look like each other. Two names that look the same are the same name.
import { NICKNAME_LEAST, NICKNAME_MOST } from '../../../game/rules/limits.js';
import { Refuse } from '../lib/errors.js';

// Names that look the same are the same: case, accents, spacing, 0/o, 1/l/i and Cyrillic, Greek or Armenian twins.
const TWINS = Object.fromEntries(
  [...'авеёкмнорстухіјѕԁԛԝαβεικμνορτυχ01iɑı|օսոհզցյøɵđɗɖħłƚŧƭƙƈƀɓƃɠɲƞƥƿƴƶʋɔɩɨɛǝəɯ'].map((c, i) => [
    c,
    [...'abeekmhopctyxljsdqwabelkmvoptyxollallounhqgjoodddhllttkcbbbgnnppyzvolleeem'][i],
  ]),
);
/** A name as it looks at a glance. It is kept in the database (players.look), so a change here needs all of them worked out again. */
export const lookOf = s =>
  [
    ...s
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\p{M} _.'-]/gu, ''),
  ]
    .map(c => TWINS[c] || c)
    .join('');
const LETTERS_ONLY = `Use ${NICKNAME_LEAST} to ${NICKNAME_MOST} letters or numbers.`;
const RESERVED = new Set(['mod', 'official', 'staff', 'system'].map(lookOf)),
  NEVER = ['admin', 'moderator', 'support', 'pepperdoku', 'hitler'].map(lookOf),
  FINE = new RegExp(['badminton', 'supporter'].map(lookOf).join('|'), 'g'); // the first as a whole name, the others also inside one. FINE: words that hold one and mean no harm
// Every letter of a name comes from one alphabet, so nobody can write another player's name with look-alikes. Japanese and Korean are written with more than one. The signs that go with a letter, as in Hindi or Thai, belong to its alphabet.
const plain =
  'Cyrillic Greek Armenian Hebrew Arabic Devanagari Bengali Gurmukhi Gujarati Tamil Telugu Kannada Malayalam Sinhala Thai Lao Myanmar Khmer Georgian Ethiopic'
    .split(' ')
    .map(s => new RegExp(`^\\p{Script=${s}}$`, 'u'));
const ALPHABETS = [
  /^(?![\u01c0-\u01c3])[a-z\u00aa\u00ba\u00c0-\u024f\u1e00-\u1eff]$/iu,
  ...plain,
  /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]$/u,
  /^[\p{Script=Hangul}\p{Script=Han}]$/u,
];
/** Players by nickname, however it is written. looked: the name that `look` was worked out from. Names that are new or were written elsewhere are worked out first. */
export async function playersCalled(sql, name) {
  for (let more = true; more;) {
    const l =
      await sql`select pid, name from players where name is not null and looked is distinct from name limit 1000`;
    more = l.length === 1000;
    if (l.length)
      await sql`update players p set look = x.look, looked = x.name from jsonb_to_recordset(${JSON.stringify(l.map(p => ({ ...p, look: lookOf(p.name) })))}::jsonb) as x(pid text, name text, look text) where p.pid = x.pid and p.name = x.name`;
  }
  return sql`select p.pid, p.name from players p join accounts a on a.pid = p.pid where p.look = ${lookOf(name)} and p.looked = p.name`;
}
/** The name as it is kept, or a refusal. rude(text): does it hold a bad word? */
export function nickname(t, rude) {
  const s = String(t ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    [...s].length < NICKNAME_LEAST ||
    [...s].length > NICKNAME_MOST ||
    !/^[\p{L}0-9][\p{L}\p{M}0-9 _.'-]*$/u.test(s) ||
    /(^|[^\p{L}\p{M}])\p{M}|\p{M}{3}/u.test(s)
  )
    throw new Refuse(LETTERS_ONLY);
  if (/[\p{Default_Ignorable_Code_Point}]/u.test(s)) throw new Refuse(LETTERS_ONLY);
  const bare = s.replace(/[ _.'-]/g, ''),
    spelled = /(^|[ _.'-])[\p{L}\p{N}]([ _.'-]+[\p{L}\p{N}]){2,}($|[ _.'-])/u.test(s); // "a b c" is read as one word
  if (
    rude(s) ||
    (spelled && rude(bare)) ||
    RESERVED.has(lookOf(s)) ||
    NEVER.some(w => lookOf(s).replace(FINE, '').includes(w))
  )
    throw new Refuse('Please pick a different name.');
  const letters = s.match(/[\p{L}\p{M}]/gu) || [];
  if (!ALPHABETS.some(a => letters.every(c => a.test(c)))) throw new Refuse('Please use one alphabet.'); // look-alike letters copy someone else's name
  return s;
}
