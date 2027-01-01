// Player accounts. Neon Auth emails a one-time code and checks it; this keeps the session, the saved
// game and the link to the player's leaderboard entry. Only the nickname is ever shown to others.
import { MINUTE_MS } from '../../../game/lib/dates.js';
import { books } from '../collection/books.js';
import { chests } from '../collection/chests.js';
import { lists } from '../leaderboards/lists.js';
import { createContext } from '../lib/context.js';
import { handler, joinActions, options, pickAction, readBody } from '../lib/http.js';
import { MAILS } from '../mail/mail-shares.js';
import { appReviewer } from './app-reviewer.js';
import { codePasses } from './code-pass.js';
import { leaving } from './leaving.js';
import { loginCode } from './login-code.js';
import { ownProfile } from './own-profile.js';
import { savedGames } from './saved-game.js';
import { sessions as createSessions } from './sessions.js';
import { signIn } from './sign-in.js';

/** The longest request, in characters: a saved game is one. */
const MAX_SAVE = 600_000;

/**
 * sql: asks the database. salt, now, list: see lib/context.js. auth: see neon-auth.js. rude(text): does it hold a bad word? tops: the leaderboards.
 * person(req): see bot-check.js. daily, unsure: mails a day, see MAILS. min: the oldest app that may still call. review: see app-reviewer.js.
 * Returns what api/account.js serves, and session(req): who is signed in, for game-api.js.
 */
export function accountApi({
  sql,
  auth,
  rude = () => false,
  salt,
  now,
  daily = MAILS.web,
  person = async () => true,
  unsure = MAILS.unsure,
  min,
  review,
  list,
  tops,
}) {
  const base = createContext({ sql, salt, now, list });
  tops ??= lists({ sql: base.sql, now: base.now });
  const box = chests(base),
    own = books({ ...base, box }),
    sessions = createSessions(base),
    passes = codePasses(base),
    reviewer = appReviewer({ ...base, review }),
    saved = savedGames({ ...base, box, own, sessions }),
    { profile, actions: profileActions } = ownProfile({ ...base, tops, rude, whole: saved.whole, sessions });
  const actions = joinActions(
    {
      code: loginCode({ ...base, auth, person, daily, unsure, reviewer, passes }),
      enter: signIn({ ...base, auth, reviewer, passes, sessions, profile }),
    },
    profileActions,
    saved.actions,
    leaving({ ...base, sessions }),
  );
  const POST = handler(async req => {
    await Promise.all([base.limit(req, 'account', MINUTE_MS, 60), sessions.session(req)]);
    const body = await readBody(req, MAX_SAVE);
    return pickAction(actions, body.do)(req, body);
  }, min);
  return { POST, OPTIONS: options, session: sessions.session, pass: passes.pass };
}
