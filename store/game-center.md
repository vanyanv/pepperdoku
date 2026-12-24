# Game Center

What to type into App Store Connect, under the app's **Growth & Marketing > Game Center** (the menu may have moved). The app looks everything up by id, and an id can never be changed once saved, so copy the ids exactly. They live in `game/center.js`; a test checks that this page and that file agree.

## Leaderboards
Both are **Classic** (they never start over), with score format **Integer**, submission type **Best Score** and sort order **High to Low**. Leave the score range empty.

| ID | Reference and display name | Description | Suffix, one / many |
| --- | --- | --- | --- |
| `pepperdoku.points` | All-time points | Every level and daily I’ve seen you solve. Needs a PepperDoku account. | point / points |
| `pepperdoku.rush` | Best Pepper Rush | The most quilts cleared in one Rush. I’m still out of breath. | quilt / quilts |

Points are the number the PepperDoku server confirmed, never the phone's own count. They are only sent for players with a PepperDoku account. Best Rush comes from the phone, as in the game itself, so it can be cheated.

## Achievements
For all twelve: **Hidden: No**, **Achievable more than once: No**, language **English (U.S.)**. Use the name for both the reference name and the display name. "Before" is Apple's pre-earned description, "after" the earned description. They add up to 910 of the 1,000 points Apple allows (100 at most each), so 90 are left for later.

| ID | Name | Before | After | Points | Picture idea |
| --- | --- | --- | --- | --- | --- |
| `pepperdoku.first` | You found me | Finish your first level. I’ll be the one napping. | You found me. I wasn’t even trying to hide. | 20 | Pepper peeking (`art/peek.webp`) |
| `pepperdoku.levels50` | Fifty beds | Finish 50 levels. I have that many beds. | 50 levels done. I slept in every one of them. | 60 | Pepper asleep (`art/sleep.webp`) |
| `pepperdoku.levels200` | The really big quilt | Finish 200 levels. The quilts get huge. | 200 levels. There was so much quilt, and you still found me. | 100 | Pepper on a large quilt |
| `pepperdoku.perfect10` | Nap Spotter | Solve 10 levels with no slips and no help. | 10 perfect solves. You have a good eye for naps. | 40 | Pepper waving (`art/wave.webp`) |
| `pepperdoku.perfect50` | Quilt Captain | Solve 50 levels with no slips and no help. | 50 perfect solves. Aye aye, Captain. | 80 | Pepper with berries (`art/berries.webp`) |
| `pepperdoku.perfect100` | Chief Nap Inspector | Solve 100 levels with no slips and no help. | 100 perfect solves. Nothing gets past you, Chief. | 100 | Pepper at a party (`art/party.webp`) |
| `pepperdoku.streak7` | A week of naps | Solve the daily nap 7 days in a row. | 7 days in a row. I kept your spot warm. | 80 | Pepper with a 7 on a patch |
| `pepperdoku.streak30` | Set my clock by you | Solve the daily nap 30 days in a row. | 30 days in a row. I don’t need an alarm anymore. | 100 | Pepper with a clock |
| `pepperdoku.rush3` | Zoomies | Clear 3 quilts in one Pepper Rush. | 3 quilts in one Rush. My paws are tingling. | 50 | Pepper running |
| `pepperdoku.rush8` | Full speed Pepper | Clear 8 quilts in one Pepper Rush. | 8 quilts in one Rush. I need a lie-down. | 100 | Pepper huffing (`art/huff.webp`) |
| `pepperdoku.cards16` | Half the card book | Collect 16 different Pepper cards. | 16 different cards, and I look good on all of them. | 80 | Two Pepper cards |
| `pepperdoku.naps1000` | A thousand naps | Find me 1,000 times. | 1,000 naps, all interrupted by you. Worth it. | 100 | Pepper with a trophy (`art/trophy.webp`) |

A player who already had progress gets everything they have earned the first time they sign in to Game Center.

## Pictures
- **Needed: 12**, one for each achievement. Square, 1024 x 1024 pixels, PNG or JPG, RGB, at least 72 ppi. Apple shows achievements in a circle, so keep Pepper in the middle and leave the corners empty.
- **Optional: 2**, one for each leaderboard, same size.
- The game's own paintings are smaller than that. Have them painted again at full size instead of stretching them.

## Order of work
1. At developer.apple.com, open the app's id under **Identifiers** and make sure **Game Center** is ticked. If you had to tick it, make the App Store Connect profile again and replace the `DIST_PROFILE` secret: a profile from before does not carry the permission, and the release build would fail to sign.
2. In App Store Connect add the 2 leaderboards and 12 achievements with their pictures.
3. On the app version's page, tick **Game Center** and add all 14 to that version, so they are reviewed together with it.
4. Try it with a TestFlight build. The test copy from Xcode with a free Apple account has no Game Center: Apple's [list of capabilities](https://developer.apple.com/help/account/reference/supported-capabilities-ios/) gives it only to the paid Apple Developer Program. That is why only Release builds ask for it (`app/ios/App/App/Release.entitlements`). In the test copy the Settings button says that Game Center did not answer or is off, and everything else works.

## For the notes to App Review
Add this to the box in `app-review-notes.md`:

> GAME CENTER: Optional. Settings, then "Sign in to Game Center". It has two leaderboards and 12 achievements, all earned by playing.
