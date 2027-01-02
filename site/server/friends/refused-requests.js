// Somebody's no is about the mailbox, so it also holds for the next account made with it. It ends when the one who said it asks, or says yes.
import { addLastingMarks, dropMark, hasMark, lastingKey } from '../lib/marks.js';

export function refusedRequests({ sql, now, salt }) {
  /** The mark that says: pid said no to them. Undefined when they have no account. */
  const keyOf = async (pid, them) => {
    const [a] = await sql`select email from accounts where pid = ${them}`;
    return a && lastingKey(salt, a.email, 'no', pid);
  };
  return {
    /** pid says no to them. */
    async remember(pid, them) {
      const key = await keyOf(pid, them);
      if (key) await addLastingMarks(sql, now(), [key]);
    },
    async forget(pid, them) {
      const key = await keyOf(pid, them);
      if (key) await dropMark(sql, key);
    },
    /** Did they say no to somebody with this email, maybe on an account that is gone? */
    isRefused: (email, them) => hasMark(sql, lastingKey(salt, email, 'no', them)),
  };
}
