// Every server function. site/build/server.js bundles this into fn/server.mjs, which api/*.js serve.
// What goes in here is real: the database, the mail, the clock. The tests put the same parts together with their own.
import { neon } from '@neondatabase/serverless';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import levels from '../../game/data/levels.json';
import { LIST } from '../../game/rules/piece-catalog.js'; // what the packs hold
import { LEVELS_WATCHED_FROM, SERVER_DEALS_FROM } from '../../game/rules/calendar.js';
import before from './before.json';
import journey from 'answers'; // every level's answer, put together by site/build/server.js
import { accountApi } from './account/account-api.js';
import { isPerson } from './account/bot-check.js';
import { neonAuth } from './account/neon-auth.js';
import { gameApi } from './game-api.js';
import { lists } from './leaderboards/lists.js';
import { batchQueries } from './lib/query-batches.js';
import { neonKeys } from './mail/neon-keys.js';
import { resend } from './mail/resend.js';
import { mailWebhook } from './mail/webhook.js';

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
const sql = batchQueries(neon(DATABASE_URL)),
  salt = DATABASE_URL, // every id and mark is made with it: after another address, nobody would find their friends, marks and passes again
  rude = t => matcher.hasMatch(t),
  site = `https://${VERCEL_PROJECT_PRODUCTION_URL}`,
  min = MIN_APP?.trim();
const tops = lists({ sql, keep: 10000 }); // the leaderboards may be ten seconds old, except for the player who looks
export const account = accountApi({
  tops,
  sql,
  salt,
  rude,
  person: isPerson,
  min,
  list: LIST,
  review: { email: REVIEW_EMAIL, code: REVIEW_CODE },
  auth: neonAuth(AUTH_URL, site),
});
export const scores = gameApi({
  tops,
  sql,
  salt,
  min,
  duels: DUEL !== '0', // DUEL=0 takes 1v1 away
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
export const mail = mailWebhook({ sql, salt, site, keys: neonKeys(AUTH_URL), send: resend(RESEND_KEY, MAIL_FROM) });
