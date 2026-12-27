# App Privacy answers

For App Store Connect, under App Privacy. Based on the server code (`site/server/`) and the app (`game/`, `app/`). Apple counts data as collected when it leaves the device and is kept longer than it takes to answer the request. Definitions checked December 24, 2026: https://developer.apple.com/app-store/app-privacy-details/

**Do you or your partners collect data from this app?** Yes.

**Is any of it used for tracking?** No, for every type. The app has no advertising or analytics code and shares nothing with advertisers or data brokers.

## Declare these
Each one: linked to the user **yes**, tracking **no**, purpose **App Functionality** only.

| Data type | Why, from the code |
| --- | --- |
| Email Address | Kept in `accounts.email` for signing in, and handed to Neon and Resend to send the code. Optional, but part of the account feature. |
| User ID | The account id, the player id and the nickname. Apple counts a screen name as a User ID. |
| Device ID | The app makes a random key per install, and the server keeps a hash of it for players without an account. The server also keeps a daily-changing hash of the IP address for about three days to stop floods of requests, and Apple asks for IP addresses to be declared by how they are used. This is the careful answer. It is not the advertising identifier. |
| Gameplay Content | Saved progress, daily moves and times, level results, points and cards (`accounts.save`, `runs`, `scores`, `solves`). |
| Product Interaction | When a level or daily was opened (`plays`, `runs`). Apple lists "saved place in a game" here, so declare it next to Gameplay Content. |
| Contacts | The list of friends inside the game: who asked whom, and the answer (`friends`). Apple counts a social graph as Contacts. The app never reads the phone's address book. |
| Other User Content | Reports about another player: who, the reason, the nickname and the time (`reports`). |

The game asks for a birth month and year before the first sign-in. They stay on the phone and are dropped at once, so there is nothing to declare for them. With a sign-in the server gets only "13 or older" and does not store it. An age range from Apple is handled the same way, and the app never sends it on.

For a player who said so, or whose iPhone did, that they are under 13, there is from then on no email, nickname, saved progress, guess, time or result on the server. What is left is the install key, when a daily was opened, the chests and reports. The labels cover the whole app, so they stay as they are.

Data from players without an account is also marked as linked, because it hangs on the key of their install.

## Answer no to these

| Data type | Why |
| --- | --- |
| Name, Phone Number, Physical Address, Other User Contact Info | Never asked for. The game asks for a nickname, not a name. |
| Health, Fitness | Not used. |
| Payment Info, Credit Info, Other Financial Info, Purchase History | Nothing is sold. Treats are not money. |
| Precise Location, Coarse Location | No location access, and the server code does not turn an IP address into a place. |
| Sensitive Info | Never asked for. |
| Age or birth date | Used on the phone only. Apple has no type of its own for it. If it is ever sent or stored, declare it under Other Data Types. |
| Emails or Text Messages, Photos or Videos, Audio Data | No chat, camera, photo library or microphone. Sharing a card opens the phone's own share sheet and sends nothing to us. |
| Customer Support | Players write from their own mail app, outside this app. Change this if a form is ever added inside the app. |
| Browsing History, Search History | None. |
| Advertising Data, Other Usage Data | No ads and no usage statistics. |
| Crash Data, Performance Data, Other Diagnostic Data | The app sends no crash or speed reports to us. |
| Environment Scanning, Hands, Head | Not used. |
| Other Data Types | Nothing else is kept. |

## Not used for
Third-Party Advertising, Developer's Advertising or Marketing, Analytics, Product Personalization, Other Purposes. The only emails the code sends are sign-in codes.

## The owner must confirm
- No analytics, log drain or extra monitoring is switched on at Vercel. The code cannot show that, and it could change "Diagnostics" or "Usage Data".
- The answers match the privacy page and the app's `PrivacyInfo.xcprivacy` file.
- Look again whenever a plugin, sign-in method, purchase or analytics tool is added.
