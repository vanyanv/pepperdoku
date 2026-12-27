# Notes for App Review

Paste the box into "Notes" in App Store Connect. It is 3,253 of the 4,000 bytes Apple allows, before the two placeholders are filled in.

- `{{REVIEW_EMAIL}}` and `{{REVIEW_CODE}}` must match the server settings `REVIEW_EMAIL` and `REVIEW_CODE`. Never write the real values in this repository.
- Also turn on "Sign-in required" and enter the email as the user name and the code as the password. Apple says the account must not expire, so leave both settings on after approval.
- The review account can't report itself, so at least one other named player has to be on the live leaderboard.
- Sign in once yourself on the build you send in, and check every button name below against it.

```
PepperDoku is a cat logic puzzle. Everything can be played without an account, except having a name on the leaderboard and keeping progress on several devices.

SIGNING IN
There are no passwords. Players get a 6-digit code by email. For review, this address takes a fixed code and no email is sent:
Email: {{REVIEW_EMAIL}}
Code: {{REVIEW_CODE}}
1. On the home screen, tap "Sign up or log in".
2. If asked, pick a birth month and year that make you 13 or older. This comes once, and not when Apple's age range already answers it.
3. Type the email address and tap "Send my code".
4. Type the code. The first time, the game asks for a nickname.
To delete the account: tap the nickname on the home screen, then "Account", "Delete my account", and tap again. You can sign in again afterward with the same code and get a new, empty account.

WHAT TO TRY
- Play: cross off squares with a tap, double-tap where Pepper is. "Rules" explains it.
- Daily: one new puzzle a day, with a calendar and an optional reminder from the phone. The reminder is off until the player turns it on.
- Cards: a new player already has enough treats for the first chest.
- Rush, Endless, and petting Pepper on the home screen.

CHESTS
A chest costs 15 treats. Treats are earned only by playing. They can't be bought, sold, traded or cashed out. The app has no in-app purchases and no ads. The odds are shown on the cards screen: each card is 70% regular, 25% rare or 5% legendary, and 5% are shiny. The first chest has a rare card or better. Cards only decorate the player's own card book and nickname. They give no advantage in the puzzles.

PLAYER CONTENT
The only thing players write that others can see is a nickname of 2 to 14 characters. There is no chat, and there are no messages or photos.
- Filter: rude, look-alike and staff-like names are refused by the server.
- Report: open the leaderboard, tap another player's name, then "Report or hide this player" (on "Today" the name opens it directly). A person looks at each report and can take the name away or take the player off the leaderboard.
- Hide: in the same place. The player disappears from the leaderboard on that device. Settings lists hidden players, with "Show again".
- Friends: with an account, open the leaderboard, then "My friends". Players ask by nickname or by sending their own link, and nobody is added without a yes. Friends share a leaderboard and see nothing more of each other. Hiding a player also removes them as a friend and turns down their requests.
- Contact: Settings, then "Support".

AGE
Accounts are for players of 13 and older. The app asks Apple's Declared Age Range, or for a birth month and year if that has no answer. Under 13 there is no account, but everything else can be played. That answer stays for a year, so to try both, delete the app in between. The birth date is never stored or sent.

OFFLINE
Levels, Endless and Rush work in airplane mode. So does a daily that was already opened, and the next chests, once the app has been online. Signing in, the leaderboard and opening a new daily need a connection. A level earns leaderboard points only when it was opened online.

PRIVACY
No tracking, analytics or advertising. The privacy policy is in Settings, under "Privacy".
```

## Contact fields
First name, last name, phone and email of a person Apple can reach: the owner fills these in, in App Store Connect only.
