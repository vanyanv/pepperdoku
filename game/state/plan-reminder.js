// The daily reminder of the iPhone app, as the player's settings want it. On the website this does nothing.
import { native } from '../platform/iphone.js';
import { E } from './game.js';

/** Plans the reminders of the next days, or takes them back. */
export const planReminder = () => native.remind(E.S.set.nap ? E.S.set.napAt : null, !!E.S.daily[E.dayKey()]);
