// What the game asks before it opens something: the seeds for its next packs and chests. An account's packs are opened by the server, see books.js.
import { packsInLog } from '../../../game/rules/packs/pack-log.js';

/** box: chests(). own: books(). guests: see players/guests.js. */
export const collectionActions = ({ box, own, guests }) => ({
  async chest({ pid, seed, log, own, account }, req) {
    // seeds for the next chests
    await guests.lucky(pid, req, account);
    return box.hand(pid, seed, log, own === true, !account);
  },
  async packs({ pid, log, account }, req) {
    // seeds for the next five-card packs, free packs, and the treats brought along
    if (!account) {
      await guests.lucky(pid, req, account);
      return box.deal(pid, log);
    }
    let [d, l] = await Promise.all([box.deal(pid, log), own.look(pid)]);
    if (!l.ready) l = await own.look(pid);
    // its secret was only made just now
    if (packsInLog(l.log) > packsInLog(log)) d = await box.deal(pid, l.log);
    return { ...d, log: l.log, more: l.more }; // an account's packs are written down here, so the phone gets the log, too
  },
});
