// 1v1: its boards and its times, which the server, the game and the practice race all go by. Times in milliseconds.
// What only the server needs, like how late a guess may arrive, is in site/server/races.js. How long a wrong guess costs is STUCK in modes.js.
import { DAY_MS } from '../lib/dates.js';

/** Sizes a board can have, from 6 by 6 on. */
export const DUEL_SIZES = [6, 7, 8, 9, 10];
/** How hard a board can be: 2 easy, 3 medium, 4 hard. */
export const DUEL_TIERS = [2, 3, 4];

/** Rounds somebody has to win: best of three. */
export const ROUNDS_TO_WIN = 2;

/** How long a friend has to say yes. */
export const INVITE_MS = 45000;
/** The countdown before a round. */
export const COUNTDOWN_MS = 3000;
/** The pause between two rounds, before the next countdown. */
export const ROUND_BREAK_MS = 5000;
/** Whoever isn't heard of for so long has left. */
export const LOST_MS = 20000;
/** Whoever did something in so short a time counts as awake. */
export const AWAKE_MS = 3e5;
/** "Not today": nobody can ask this player for half a day. */
export const CALM_MS = DAY_MS / 2;
/** How long a run waits for the friend who was asleep. */
export const RUN_WAIT_MS = 3 * DAY_MS;
