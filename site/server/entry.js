// Every server function. build.mjs bundles this into fn/server.mjs, which api/*.js serve.
import { neon } from '@neondatabase/serverless';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import levels from '../../game/levels.json';
import before from './before.json';
import journey from 'answers'; // every level's answer, put together by build.mjs
import { accounts, neonAuth } from './account.js';
import { board } from './board.js';
import { lists } from './lists.js';
import { person } from './person.js';
import { LIST } from '../../game/data/pieces.js'; // what the packs hold
import { LEVELS_WATCHED_FROM, SERVER_DEALS_FROM } from '../../game/rules/calendar.js';
import { mailer, neonKeys, resend } from './mail.js';
import { together } from './together.js';

const {
  DATABASE_URL,
  AUTH_URL,
  RESEND_KEY,
  MAIL_FROM,
  VERCEL_PROJECT_PRODUCTION_URL,
  MIN_APP,
  REVIEW_EMAIL,
  REVIEW_CODE,
  DUEL,
} = process.env;
const answers = levels.daily.map(d => String(d.s)),
  matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const sql = together(neon(DATABASE_URL)),
  salt = DATABASE_URL,
  rude = t => matcher.hasMatch(t),
  site = `https://${VERCEL_PROJECT_PRODUCTION_URL}`,
  min = MIN_APP?.trim();
const tops = lists({ sql, keep: 10000 }); // the leaderboards may be ten seconds old, except for the player who looks
export const account = accounts({
  tops,
  sql,
  salt,
  rude,
  person,
  min,
  list: LIST,
  review: { email: REVIEW_EMAIL, code: REVIEW_CODE },
  auth: neonAuth(AUTH_URL, site),
});
export const scores = board({
  tops,
  sql,
  salt,
  min,
  duels: DUEL !== '0' /* DUEL=0 takes 1v1 away */,
  keep: 45000,
  days: async () => answers,
  levels: async () => journey,
  depths: levels.journey.map(l => l.d),
  list: LIST,
  session: account.session,
  since: SERVER_DEALS_FROM,
  watched: LEVELS_WATCHED_FROM,
  before: new Map(before.answers.split(' ').map((s, i) => [before.from + i, s])),
});
export const mail = mailer({ sql, salt, site, keys: neonKeys(AUTH_URL), send: resend(RESEND_KEY, MAIL_FROM) });
