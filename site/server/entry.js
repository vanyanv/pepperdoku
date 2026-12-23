// The leaderboard as one Vercel Function. build.mjs bundles this into fn/board.mjs, which api/board.js serves.
import { neon } from '@neondatabase/serverless';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import levels from '../../game/levels.json';
import { board } from './board.js';

const answers = levels.daily.map(d => String(d.s)), rude = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
export const { GET, POST } = board({ sql: neon(process.env.DATABASE_URL), days: async () => answers, rude: t => rude.hasMatch(t), salt: process.env.DATABASE_URL });
