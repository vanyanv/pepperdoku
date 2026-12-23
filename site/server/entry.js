// Both server functions. build.mjs bundles this into fn/server.mjs, which api/*.js serve.
import { neon } from '@neondatabase/serverless';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import levels from '../../game/levels.json';
import journey from 'answers'; // every level's answer, put together by build.mjs
import { accounts, neonAuth } from './account.js';
import { board } from './board.js';

const { DATABASE_URL, AUTH_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
const answers = levels.daily.map(d => String(d.s)), matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const sql = neon(DATABASE_URL), salt = DATABASE_URL, rude = t => matcher.hasMatch(t);
export const account = accounts({ sql, salt, rude, auth: neonAuth(AUTH_URL, `https://${VERCEL_PROJECT_PRODUCTION_URL}`) });
export const scores = board({ sql, salt, days: async () => answers, levels: async () => journey, session: account.session });
