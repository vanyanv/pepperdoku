// Days and times. A day is the text 2026-12-24, and a day number counts the days since January 1, 1970.
//
// There are two kinds of today. localDay() goes by the clock of this device, utcDay() by the one in London without summer time. The daily and the
// streak go by the device, the server by UTC. Never swap them: it only shows in the evening, or far away.

export const MINUTE_MS = 60000,
  HOUR_MS = 36e5,
  DAY_MS = 864e5;

const pad = number => String(number).padStart(2, '0');

/** The day on this device. */
export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The day in UTC. For a day number: utcDay(number * DAY_MS). */
export const utcDay = ms => new Date(ms).toISOString().slice(0, 10);

/** The number of a day. NaN for anything that is no day, or not written exactly like 2026-12-24. */
export function dayNumber(day) {
  const ms = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(day) : NaN;
  // February 30 is turned down, or read as a day of March: then it doesn't come out as it went in
  return Number.isFinite(ms) && utcDay(ms) === day ? ms / DAY_MS : NaN;
}

/** Whether this is a day that exists, written like 2026-12-24. */
export const isDay = day => Number.isFinite(dayNumber(day));

const formatters = new Map(); // made once: thirty new ones take a slow phone 15 ms
/** A day in words: "December 24". options: which parts, as for Intl.DateTimeFormat. */
export function dayInWords(day, options = { month: 'long', day: 'numeric' }) {
  const key = JSON.stringify(options),
    noon = new Date(day + 'T12:00Z');
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }));
  return isNaN(noon) ? 'Invalid Date' : formatters.get(key).format(noon);
}
/** The same where there is little room: "Dec 24". */
export const shortDay = day => dayInWords(day, { month: 'short', day: 'numeric' });

/** How many days a month has. month: 1 to 12. */
export const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** How many places stay empty before the 1st when a week starts on Monday: 0 to 6. month: 1 to 12. */
export const blanksBeforeMonth = (year, month) => (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;

/** A length of time as on a clock: 1:42, and 1:04:03 from an hour on. Begun seconds don't count. */
export function formatClock(ms) {
  const seconds = Math.floor(ms / 1000),
    minutes = (seconds / 60) | 0;
  return minutes > 59
    ? `${(minutes / 60) | 0}:${pad(minutes % 60)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
}
