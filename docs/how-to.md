# How to change PepperDoku

Short recipes for common changes. Every path starts at the top folder of the repository.

**Where things go.** The layers, from the bottom up, are in `LAYERS` in `tools/check-layers.mjs`. A file imports only from its own folder or from an earlier layer. One folder in `game/screens/` never imports from another one: it asks by name, with `openScreen('name')`. File names are unique, and a script has at most 420 lines.

**Before every push** run `npm run format`, then `npm run check`, then `npm run test:node`. A word after `--` runs only the test files with that word in their path: `npm run test:node -- packs`.

**Two rules for everything.** Names of saved fields, ids and modes never change, because players have them in their saves and links. Old apps and open pages keep calling the server for a long time, so what it answered yesterday must still work today.

## 1. Add a screen

1. Make a file in the folder of its subject in `game/screens/`. It registers itself: `VIEW.name = () => ({ ink, title, note, body, acts, wire })`. Import `VIEW` from `game/ui/open-screen.js`, whose header explains every field.
2. Add the name to `screens` of an entry in `ROUTES` in `game/screens/routes.js`, or make a new entry. A small screen behind the Menu belongs to the entry `menus`: import its file in `game/screens/menu-screens.js`.
3. Open it from somewhere with `openScreen('name')`. Its section in the page is made by itself.
4. If it needs styles, put a CSS file beside the script and add one `<link>` to the screens in `game/index.html`.
5. If it has a white or colored ground of its own, give it night colors in `game/ui/styles/night-screens.css`.
6. If you made a new entry in `ROUTES` that should be fetched ahead, add it to `MODULES` in `game/start/load-ahead.js`.
7. Add the name to the lists of screens in `tests/looks.cjs`, `tests/browser/night.cjs` and `tests/browser/fit.cjs`.

**Check:** `npm run check:layers`, then `npm run test:browser -- night fit`. On your own computer the screen opens at `/#name` if the name has only small letters.

**Careful:** Anything a player typed goes through `escapeHtml()` from `game/lib/text.js`. Without `back`, the corner button and the phone's Back lead to the page this one was opened from. `start` says where they lead when there is none, after a board for example, and `back: null` means there is no way back.

## 2. Add a screen with tabs

1. Make the screen as in recipe 1.
2. In `body`, call `tabPanels(key, [[name, ink, html], ...])` from `game/ui/tabs.js`. The key must be one that no other screen has.
3. In `wire`, call `wireTabPanels(section)`. `game/screens/settings/settings.js` is a good example.
4. If each tab has to load something first, use `tabRow(tabs, open, label)` and `onTabs(inside, openTab)` from the same file instead. They open the screen anew at each tap.
5. Add the screen to the ones with tabs in `tests/browser/pages.cjs`.

**Check:** `npm run test:browser -- pages`.

**Careful:** A tab without HTML is left out, so the numbers of the tabs after it move. The styles for all tabs are in `game/ui/styles/tabs.css`; do not make new ones for one screen.

## 3. Add a setting

1. Add the field with its default to `set` in `freshSave()` in `game/state/save-format.js`. Old saves get the default by themselves.
2. Add a row to `SWITCHES` in `game/screens/settings/settings.js`, under the tab where it belongs. For a choice of several things, use `choiceStrip` there.
3. Read it where it matters, as `E.S.set.name`.
4. If it has to act at once, add it to `apply` in `game/screens/settings/settings.js` and to `applySettings` in `game/start/player-settings.js`, which also runs at the start.
5. If it should follow the account to other devices, add it to `picksOf` and `takePicks` in `game/state/account/synced-settings.js`.

**Check:** `npm run test:node -- engine people`.

**Careful:** In step 5, do not add it to the list `SWITCHES` of that file. Picks are compared as text, so a new field for everybody would make every old pick look new. Send it only while it is on, as `calm` does. Sound, music and buzz stay on the device on purpose.

## 4. Add a game mode

This is the change that needs the most places. Copy the nearest mode (endless is the simplest) and go through the list.

1. **Rules:** an entry in `RULES` in `game/rules/modes.js`: lives, help, costs and the words for them.
2. **Letter:** choose a free letter. The ones in use are in the header of `game/state/open-board.js`.
3. **Engine:** a file like `game/state/endless-mode.js`, added to `createParts` and to what `game/state/game.js` returns.
4. **Opening a board:** `slotOf`, `keep`, `start` and `restart` in `game/state/open-board.js`.
5. **Ending:** `FINISH`, `wasSolved`, `isNewToPlayer`, `win` and `lose` in `game/state/ending.js`.
6. **Save:** new fields in `freshSave()` in `game/state/save-format.js`, and how two devices are put together in `game/state/account/merge-saves.js`. If the server keeps them, too: `site/server/collection/merge-saves.js`.
7. **Clock, moves, help:** only if they differ: `game/state/clock.js`, `game/state/moves.js`, `game/state/help-prices.js`.
8. **Treats:** `MODE_TREATS` in `game/rules/packs/treats.js`, and the row that says what pays in `game/screens/packs/treats-and-stars.js`.
9. **Modes poster:** `WAYS` and `ROOM` in `game/parts/mode-list.js`, `NEEDS` in `game/screens/home/mode-bands.js`, and the sentence "Four other ways to play." in `game/screens/home/posters.js`.
10. **Its colors:** `game/parts/mode-list.css`, and by night `game/ui/styles/night.css`.
11. **Board:** its title in `game/board/board-status.js`, its color in `game/board/board-cloth.js`, and `game/board/board-state.js` if the board must know the mode.
12. **Leaving and pausing:** `homePoster` in `game/screens/play/play-window.js`, and `game/screens/play/pause-sheet.js`.
13. **Won and lost:** `nextStep` in `game/screens/play/won-poster.js`, then `game/screens/play/won-words.js`, `game/screens/play/lost-poster.js` and `game/screens/play/share-texts.js`.
14. **Its own screen,** if it has one: recipe 1. `game/screens/endless/endless.js` is the example.
15. **Shared links,** if it can be shared: `KINDS` in `game/screens/shared-link/read-link.js`, `CHALLENGES` in `game/screens/shared-link/challenges.js`, and `FIXED` in `site/share/texts.js`.
16. **News:** recipe 12.

**Check:** `npm run test:node -- engine why people`, then `npm run test:browser -- modes`.

**Careful:** The letter is saved and sent to the server, so it stays for ever. A mode with a leaderboard of its own also needs a list on the server; Hardcore, in `site/server/hardcore/`, shows how much that is.

## 5. Add cards to a pack, or a new pack

What a player owns is not saved as a list. It is worked out again from a seed and a log at every start. So `PIECES` and `PACK_CONTENTS` only ever grow at the end.

**New cards or outfits in a pack that is out**

1. Make the pictures with the tool of the pack (`tools/nine.py`, `tools/sin.py`, `tools/layered.py` for cards whose layers stand one behind the other, or `tools/paintings.py` for paintings that the game prints itself). Then run `node tools/print.cjs <ids>`, `python3 tools/eyes.py` for outfits, and `node site/og.mjs` for shared links.
2. Add the rows at the end of `PIECES` in `game/data/piece-list.js`. Use `add_pieces(rows)` in `tools/piece_lists.py`, which refuses anything that would move an old row. The header of the list explains each place in a row.
3. Add one sentence for each to `game/lines.json` (`add_lines` in the same tool).
4. Say how each card shines: a row in `game/data/prints-nine-lives.js` or `game/data/prints-sin-pack.js` for cards that were printed ahead, a row like those in `game/data/prints-cat-gods.js` for a layered card (`tools/layered.py` writes them), or `PICTURE_FOILS` and `PICTURE_PLACES` in `game/data/prints-painted.js`.
   A card that answers to a finger (`game/graphics/finger-card.js`) also has a `look` in its row. That name is a row in `FINGER_LOOKS` in `game/graphics/finger-looks.js`, which pairs a shader with how it moves, and its id needs a row in `game/data/finger-cards.js`, which says what one can do with it. `far-dinner-*.js` are the examples. Nothing may need the finger: the button under the card does it too.
5. An outfit in a living place needs a row in `SCENES` in `game/graphics/outfit-scenes.js`. A film that must be cut needs one in `FILM_FOCUS` in `game/data/film-focus.js`.
6. Put them on sale with one new line at the end of `PACK_CONTENTS` in `game/data/pack-list.js`. `things` is the number of rows `PIECES` has now. Leave the old lines alone.

**A new pack.** Do all of the above, and also:

7. Add a row at the very end of `PACK_LIST` in `game/data/pack-list.js`, after `family`. Its place is its number for good. Then give it a place in `SHELF_ORDER`.
8. Give it at least five regular cards (kind 0). A pack deals five different ones.
9. Add its pictures: `back<number>.webp` and `w<file>.webp` in `game/art/cards/small/`, and `w<file>.webp`, `s<file>.webp`, `back<number>.webp` and `r<number>.webp` in `game/screens/packs/opening/a/`. `node tools/rear.cjs <number>` makes the last one.
10. Some code still knows packs by name or number. Look at each of these:
    - `PACK_LOOKS` and `roomOf` in `game/screens/packs/opening/opening-packs.js`. The looks go by number, so the family (9), which is never opened, has a row too.
    - `opens` and `world` in `PACK_LOOKS`, if it is not torn like the others. `wayOf` in `game/screens/packs/opening/opening.js` knows the ways to open a pack, and `struck-pack.js` and `launched-pack.js` are examples. Both end in `behind-pack.js`, where the one who slept behind the pack wakes up.
    - `sheetsOf` and `isLayered` in `game/art.js`, which know by the start of an id which cards were printed ahead, and which have layers. A pack that the game prints itself needs nothing there.
    - `NINE_LIVES`, `SIN_PACK` and `LAYERED` in `game/rules/printed-cards.js`, and `mountOwned` in `game/graphics/owned-card.js`.
    - `SIGNS` and `OWN_PRINT` in `game/graphics/print-signs.js`. From number 7 on, a pack has no sign of its own.
    - The eyes in `game/screens/packs/opening/nine-eyes.js` and the horns in `game/screens/packs/opening/opening.js`, if it should have something like that.
    - The folder of its sheets in `game/art.js`, and `PUBLIC` in `site/build/names.js`.
    - The lists `STILL` and `EARS` in `tools/eyes.py`.

**Check:** `npm run test:node -- piece-data` finds most of what was forgotten. Then run `npm run test:node -- golden-packs packs cards purse keep server people` and `OUT=/tmp/x node site/build.mjs`, and open the pack once by hand.

**Careful:** `tests/golden-packs.mjs` fails at the first new line, because its made-up players also try the line after the last one. Before you add the line, and in a commit of its own, let the test skip that step but still throw the same dice. A new line for an old pack also changes `replay` through `stillDone`, so give that a fingerprint of its own first. After that, only `prices` and the fingerprint of `stillDone` may change. If `replay` changes, stop: cards that players own would change. Never touch `game/rules/packs/old-pack-list.js`, `game/rules/packs/old-dealing.js`, `game/rules/old-chests.js`, `game/rules/dice.js`, or the odds in `game/rules/packs/todays-packs.js`. Deploy the server together with the game.

## 6. Change what a hint or a wrong guess costs

There are three different prices. Find out first which one you mean.

**Time on the daily puzzle**

1. Do not change `HINT` or `FIND` in `game/rules/points.js`: days that were played would be counted again. Add new constants there, a new date beside `HELP_COSTS_MORE_FROM` in `game/rules/calendar.js`, and a new case in `penalty` and `daySlips`.
2. The server has the same switch by date in its own queries: `site/server/leaderboards/day-lists.js`, `site/server/leaderboards/answers.js`, `site/server/leaderboards/old-answers.js` and `site/server/account/guest-merge.js`.
3. Let the words read the new constants: `RULES` in `game/rules/modes.js`, `game/screens/leaderboard/how-it-counts.js`, and `WHAT_WINS` in `game/screens/leaderboard/leaderboard-rows.js`.

**Points on the leaderboard**

1. Change `left` (what a slip leaves), `STEPS` or `DAILY` in `game/rules/points.js`.
2. Change `points_of()` and `add_week()` in `site/server/schema.sql` in the same way. The database counts by itself.
3. Change the sentences in `game/screens/leaderboard/how-it-counts.js`, `game/state/first-steps.js` and `game/board/how-to-play-sheet.js`.

**Lives, and how many hints there are**

1. The lives of a mode are in `RULES` in `game/rules/modes.js`. The number 3 also stands in `game/state/help-prices.js` and `game/state/open-board.js`.
2. How many hints one try may use is `MOST_IN_A_TRY` in `game/state/help.js`. How many come back is `HINT_EVERY`, `MOST_HELP` and `giveForWeek` in `game/state/ending.js`. What a new player starts with is in `freshSave()` in `game/state/save-format.js`. How to play says it in words: `game/board/how-to-play-sheet.js`.
3. What a wrong guess costs in 1v1 is `STUCK` in `game/rules/modes.js`. The server has its own limit in `site/server/duel/duel-rules.js`.

**Check:** `npm run test:node -- engine why lists server`, then `npm run test:browser -- rules`. Some tests hold the sentences word for word.

**Careful:** `tests/server/lists.test.mjs` compares the points of the game with those of the database. A week is added up again from its solved boards, so new points can also change boards that were solved before.

## 7. Change a daily reward or treats

1. All amounts are at the top of `game/rules/packs/treats.js`. The server counts with the same file. What a pack costs is `PACK_PRICE` in `game/rules/packs/prices.js`.
2. Some sentences have the number written by hand: `game/screens/welcome/tour.js`, `game/screens/calendar/calendar-screen.js`, `game/screens/home/posters.js` and `game/screens/leaderboard/how-it-counts.js`. Look for more with `grep -rn "treats" game/screens`.
3. Hints and finds as a reward are given by `giveHelp` and `giveForWeek` in `game/state/ending.js`.

**Free packs for everybody:** add a line to `PRESENTS` in `game/rules/packs/prices.js`, with its last moment in `game/rules/calendar.js`. That moment has to be after the release. Every account made before it has them, on top of older presents. Nothing is handed out or stored, so there is no database step. Never take a line away, and never move a moment that is over. The letter says it with the features `freePacks` and `packsForJoining`, see `game/data/news-list.js`.

**Check:** `npm run test:node -- packs purse server`.

**Careful:** A finished daily is saved without its amount. `treatsIn` multiplies all dailies ever played by today's `DAILY_TREATS` and `SEVENTH_DAILY_TREATS`, so a new number changes the balance of every player back to their first day. For another amount from now on, you need a date and both amounts. Treats for levels and modes are saved as numbers and change only from now on, but `believedTreats` also has a ceiling made from these constants. Never change the amounts in `game/rules/old-chests.js`.

## 8. Change a color

1. By day: `:root` in `game/ui/styles/tokens.css`.
2. By night: `:root` in `game/ui/styles/night.css`.
3. In drawn pictures (shared pictures, WebGL, previews of links): `DAY_INKS`, `OPENING_INKS` and `STAGE_INKS` in `game/data/inks.js`.
4. Three places have copies of their own: `INKS` in `game/rules/printed-cards.js`, `PACK_LOOKS` in `game/screens/packs/opening/opening-packs.js`, and `:root` in `game/screens/packs/opening/opening.css`.
5. The patches of the boards, by day and by night, are in `game/board/board-inks.js`.
6. Find the rest by its old value, for example `grep -rni "ff5a36" game site tests --include=*.js --include=*.css --include=*.html --include=*.mjs --include=*.cjs`. The mail, the privacy and support pages, the previews and the icons have it, too.
7. If cards or previews changed, make their pictures again with `node tools/print.cjs <ids>` and `node site/og.mjs`.

**Check:** `npm run test:browser -- kit night`, and look at every screen with `node tests/looks.cjs`.

**Careful:** I know of no test that compares the styles with `game/data/inks.js`, so a forgotten copy shows only to the eye. The colors of the boards were chosen so that color-blind players can tell the patches apart.

## 9. Add a sound

1. Add an entry to `EFFECTS` in `game/sound/game-effects.js`: `name: { loudness, render }`. Sounds are computed, there are no sound files.
2. Add the name to `RENDER_ORDER` in `game/sound/render-sound.js`, so that it is ready before it is needed.
3. Play it with `audio.play('name')` from `game/sound/game-sounds.js`.
4. Sounds of opening a pack and of cards in the hand are others: `handSounds` in `game/sound/opening-sounds.js`.

**Check:** `npm run check:layers`, then listen to it in the game.

**Careful:** A wrong name makes no sound and no error. The name is also the seed of the sound, so a new name makes it sound a little different. The files behind `game/sound/game-sounds.js` import nothing from other folders, because they also run in a worker.

## 10. Add a column to a leaderboard

1. Find the list on the server. Each has its own SQL, and each has several queries (the top, the places around you, your own row) that all need the new value: `site/server/leaderboards/points-lists.js`, `site/server/leaderboards/day-lists.js` or `site/server/leaderboards/hardcore-list.js`.
2. `tell` in `site/server/leaderboards/answers.js` passes on every field except a few that it names. Look whether yours is one of them.
3. If the week's points need it, add it to the table `weeks` and to `add_week()` in `site/server/schema.sql`.
4. Draw it in `pointsRow`, `dayRow` or `runRow` in `game/screens/leaderboard/leaderboard-rows.js`.
5. Make room in every `grid-template-columns` of `game/screens/leaderboard/leaderboard.css`. There is one for each list and width.
6. Explain it in `game/screens/leaderboard/how-it-counts.js`.
7. If it shows something new about a player, say so in `site/src/pages/privacy.html` and in `game/screens/profile/who-sees-what.js`.

**Check:** `npm run test:node -- lists server`, and look at it on a narrow phone with large text.

**Careful:** Add fields, never rename or remove one: older apps read the same answers. Leave `site/server/leaderboards/old-answers.js` and `site/server/leaderboards/old-points-lists.js` as they are.

## 11. Add a server call

1. Write the action in the folder of its subject in `site/server/`, as `name: async (body, req) => answer`. `site/server/friends/friends.js` is an example.
2. A new group of actions is added to `joinActions` in `site/server/game-api.js`. Calls about the account itself are in `site/server/account/account-api.js`.
3. Check who asks with `needAccount` or `needNickname` from `site/server/lib/guards.js`. Refuse with `Refuse` or `badRequest` from `site/server/lib/errors.js`.
4. Limit how often it may be called with `limit` from `site/server/lib/limiter.js`. Limits that the game must know as well are in `game/rules/limits.js`.
5. New tables go at the end of `site/server/schema.sql`. The file runs again and again, so write `if not exists`.
6. Call it with `calls.board({ do: 'name' })` from `game/state/account/server-calls.js`, in the fitting file of `game/state/account/`, and let `createPeople` in `game/state/account/account.js` hand it out.
7. Test both sides: `tests/server/server.test.mjs` and `tests/state/people.mjs`.

**Check:** `npm run test:node -- server people`.

**Careful:** Players see the text of a refusal. Two actions with one name stop the server at the start. The rights on a new table are given by hand; the comments in the schema say how. Never trust a time, a score or an id that the page sends.

## 12. Write a news entry and raise the version

1. Raise `VERSION` in `game/config.js`. The middle number is for something new, the last one for repairs.
2. Write the same version at the top of `CHANGELOG.md`, with the date, like the entries below it.
3. If players should hear of it, add an entry at the top of `NEWS` in `game/data/news-list.js`. Its header explains every field. What a line may depend on is in `FEATURES` in `game/state/news-read.js`.
4. For the iPhone app, raise `CURRENT_PROJECT_VERSION` in `app/ios/App/Pepper.xcconfig` as `app/README.md` says.

**Check:** `OUT=/tmp/x node site/build.mjs`. It stops when the two versions differ.

**Careful:** A `letter` comes over the home screen once for everybody, so use it only for something big.

## 13. Add a test

1. For a check in an existing file, add it there and raise the number of that file in `CHECKS` in `tests/run.js`.
2. A new file without a browser goes into `tests/rules/`, `tests/state/` or `tests/server/`. It prints `ok  name` or `FAIL name` for each check and ends with code 1 if one failed. Add it to `CHECKS` with its number of checks.
3. A test of the server gets a database from `createDatabase` in `tests/server/database.mjs`.
4. A new browser test goes into `tests/browser/`, starts a player with `tests/lib/guest.cjs`, reports with `tests/lib/report.cjs`, and is added to `FILES` in `tests/browser/run.js`.
5. Ask for modules of the game by name through `tests/paths.cjs`, so a file can move without the test being changed.

**Check:** `npm run test:node -- word` or `npm run test:browser -- word`, with a word from the name of the file. Break the code once on purpose and see the test fail.

**Careful:** Fewer checks than the number in the list count as a failure, so a test that stops half-way is noticed. The golden tests hold fingerprints of old results. Renew one only when you changed that rule on purpose.
