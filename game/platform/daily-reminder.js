// The daily reminder of the iPhone app: one for each of the next two weeks, so it stops by itself when nobody comes back.
import { call, callQuietly, isApp } from './capacitor.js';

const DAYS = 14;
const SOONEST = 60_000; // ms from now: nearer than that is too late to plan
const IDS = Array.from({ length: DAYS }, (_, i) => ({ id: 100 + i }));
const WORDS = [
  'I found a new spot. Bet you can’t find me.',
  'Today’s puzzle is here. Come and look.',
  'It’s quiet here. Too quiet. Come find me?',
  'New puzzle, same cat. Where am I?',
];

let planned = ''; // what iOS was told last
let planning = Promise.resolve();

const reminderFor = (today, daysAhead, hour) => ({
  id: IDS[daysAhead].id,
  title: 'Daily puzzle',
  body: WORDS[(today.getDate() + daysAhead) % WORDS.length],
  schedule: { at: new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysAhead, hour) },
});

/** hour: when to remind, or null for never. isDone: today's puzzle has been solved already. */
export function planReminders(hour, isDone) {
  const today = new Date(),
    plan = `${hour} ${isDone} ${today.toDateString()}`;
  if (!isApp || plan === planned) return;
  planned = plan;
  const notifications =
    hour == null
      ? []
      : IDS.map((_, i) => reminderFor(today, i, hour)).filter(
          (reminder, i) => reminder.schedule.at > Date.now() + SOONEST && (i || !isDone),
        );
  const tryAgainNextTime = () => {
    if (planned === plan) planned = '';
  };
  planning = planning.then(async () => {
    await call('LocalNotifications', 'cancel', { notifications: IDS }).catch(tryAgainNextTime);
    if (notifications.length) await call('LocalNotifications', 'schedule', { notifications }).catch(tryAgainNextTime);
  });
}

/** Asks the player whether the app may remind them. */
export const mayRemind = async () =>
  (await callQuietly('LocalNotifications', 'requestPermissions', {}, 0))?.display === 'granted';
