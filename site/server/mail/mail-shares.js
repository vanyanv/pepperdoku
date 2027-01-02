// How the day's mails are shared out.

/** Sign-in codes a day: new players and those with an account, on the website and in the app. On the website each has its own share. The app, and browsers that fail the bot check (inside the website's shares), have one for both, so what is left of it tells nobody who has an account. All of them fit under the 100 mails a day that Resend sends for free. */
export const MAILS = { web: 50, webKnown: 30, app: 18, unsure: 20, all: 98, again: 10 }; // again: how many of these can be codes for a mailbox that already had three that day
