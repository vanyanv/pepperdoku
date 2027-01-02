// Moments as the database takes them. Days and their numbers are in game/lib/dates.js.

import { DAY_MS, dayNumber, utcDay } from '../../../game/lib/dates.js';

/** A moment in milliseconds as text: 2026-12-24T10:00:00.000Z */
export const isoTime = ms => new Date(ms).toISOString();
/** The day with this number: 2026-12-24. Its number is numberOfDay(day). */
export const dayOfNumber = number => utcDay(number * DAY_MS);
/** The number of a day that a request brought along. NaN for anything that is no day. A request can hold anything, and a list with one day in it would pass for that day. */
export const numberOfDay = day => (typeof day === 'string' ? dayNumber(day) : NaN);
