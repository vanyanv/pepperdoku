// A player's own link: whoever opens it can ask to be friends.
import { randomBytes } from 'node:crypto';
import { DAY_MS } from '../../../game/lib/dates.js';
import { FRIEND_CODE_LENGTH } from '../../../game/rules/limits.js';
import { Refuse } from '../lib/errors.js';

/** No i, l, o, 0 and 1: they are easily mistaken for each other. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789',
  CODE = new RegExp(`^[${LETTERS}]{${FRIEND_CODE_LENGTH}}$`);
/** New links a day. */
const LINKS = 20;

function newCode() {
  let code = '';
  while (code.length < FRIEND_CODE_LENGTH)
    for (const byte of randomBytes(16))
      // 248 is 8 times 31: this way every letter is as likely as any other
      if (byte < 248 && code.length < FRIEND_CODE_LENGTH) code += LETTERS[byte % LETTERS.length];
  return code;
}
const gone = () => new Refuse('This link doesn’t work any more. Ask your friend for a new one.', 404);
export const friendLinks = ({ sql, limit }) => ({
  gone,
  /** Whose link is this? */
  async byCode(code) {
    const [p] =
      typeof code === 'string' && CODE.test(code)
        ? await sql`select p.pid, p.name from players p join accounts a on a.pid = p.pid where p.friend = ${code} and p.name is not null`
        : [];
    if (!p) throw gone();
    return p;
  },
  /** The player's own code, the same one every time until they want a new one. The old one stops working then. */
  async codeOf(pid, fresh) {
    if (fresh) {
      await limit(null, 'friend:link:' + pid, DAY_MS, LINKS);
      await sql`update players set friend = null where pid = ${pid}`;
    }
    await sql`update players set friend = ${newCode()} where pid = ${pid} and friend is null`;
    return (await sql`select friend from players where pid = ${pid}`)[0].friend;
  },
});
