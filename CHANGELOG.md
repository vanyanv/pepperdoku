# What changed

Versions are `big.feature.fix`: the middle number goes up for new features, the last for fixes.

## 2.35.0 (2027-01-02)
- Far From Dinner is the seventh pack: 52 cards, three of them movies with sound, and 3 outfits. It costs 15 treats and has the chances of every other pack.
- Fifteen of its cards answer to a finger: food floats away, a light goes round a planet, a black hole bends the card. A button under each does the same.
- Its opening: hold the pack, it counts down, flies and falls into a black hole. In calm mode it just opens.
- Five more free packs for everybody with an account, for any pack, on top of what is left of the others. Every account made before the end of January 10, 2027 in California has them (`PRESENTS` in `game/rules/packs/prices.js`).
- Packs that were opened keep what was in them. The new pack is a new line of `PACK_CONTENTS`.
- The website writes the list of all pieces shorter, so the start stays under 210 KB.
- Going back to 2.34.0: it doesn't know the new pack, so fix forward once somebody has opened one. No database step; site and server together, because the server deals the packs.

## 2.34.0 (2027-01-02)
- Ten free packs for everybody with an account, for any pack, on top of what is left of the first ten. Every account made before the end of January 10, 2027 in California has them (`PRESENTS` in `game/rules/packs/prices.js`). Without an account Pepper says until when signing up brings them.
- Six packs, 15 treats each, with one table of chances for all: Snowed In, Nine Lives, The Sin Pack, Classic, Make Believe and Cat Gods. The cards of Christmas, The Day After, Deluxe and World Tour are in them now.
- One ladder: Regular, Rare, Super rare, Full art, Legendary, Special art, Movie, Family. The marks stand beside a card, never on it.
- Lizzy, Jack and the Baby Peppers are in every pack and have a page of their own in the album.
- 29 new cards, three of them movies with sound. Every pack has a movie now, and every step of the ladder from super rare up.
- Treats only open packs. Stars pick any missing card or outfit.
- A legendary comes with the 30th pack at the latest, an outfit with the 90th, whatever packs they are.
- Packs that were opened keep what was in them. Today's packs have letters of their own in the log.
- An outfit that is tried on names its pack, and a gray card inside a pack says how to get it.
- Faster everywhere, above all on iPhones. The code has a new order, see docs/architecture.md.
- Cat Gods is the sixth pack: 52 cards, three of them movies, 3 outfits, and an opening of its own.
- Fixed: the best card of a Deluxe pack comes last, and the bag moves while it waits. A player's page no longer stays at "One moment…".
- Friends: one page with the requests, whom you asked and all friends from A to Z. A request can be taken back, a wrong No undone, and a tap shows who is asking. Pepper says who wants to be friends and who said yes, never during a puzzle. Hiding asks first and works for both, on the server too (`site/server/friends/hidden-from.js`).
- X and the phone's Back lead to the page somebody came from, and a second Back leaves the board. Both privacy switches are on one page.
- The board: a win says its points, treats and help, Pause says what you own and leads to Settings and back, a tap on the hearts says what they mean, Restart keeps a Pepper that Find Pepper showed. Rush ends with its last board. Endless opens the size that is picked and asks before a board goes.
- Levels lead to the ones that aren't perfect, half-done days and levels are marked, the calendar comes back to its month, and the Daily page says which missed day saves the streak.
- New players: the lessons go by level, also after signing up, and the first daily explains its clock. How to play has a part for who is stuck. Every way to earn treats can be tapped.
- 1v1: who wanted to race and who is racing stands in the row, and when nobody answers you can race at once and they later.
- Cards and outfits: Next follows the list you came from, "New" stays until you've looked, the shelf can be emptied, friends' cards open large. Outfits shows what she wears, has "Take it off" and a name under each.
- Signing up no longer says that cards were swapped when they weren't. News counts the letters that are new. Night mode goes with the account.
- Going back to 2.33.0: it doesn't know the new letters, so fix forward once somebody has opened a pack. No database step; site and server together.

## 2.33.0 (2026-12-31)
- 1v1: a wrong guess costs 5 seconds on an easy board, 10 on a medium one and 20 on a hard one. The second of a round costs twice that, any after it three times. It was always 5. Finding a Pepper doesn't bring it down, a new round does. The same goes for a run against a friend who is asleep and for practice; the line above the board says what the next one costs. The numbers are `STUCK` in `game/rules.js`.
- The server still accepts a guess 5 seconds after a wrong one, because a page opened before this version knows only that. No database step, and runs that already wait stay as they are.

## 2.32.0 (2026-12-31)
- Levels pay treats without a daily limit: 2 for a perfect one among the first ten of a day, 1 for any other, 5 for a hard one, 12 for a Big quilt. Endless, Rush, Hardcore and 1v1 share up to 60 a day of their own. The server takes a phone's word up to 200 a day, which leaves room for levels solved offline or before signing up, and above that as far as the levels it has checked can have paid (`believed` in `game/packs.js`).
- Nine Lives: legendary cards come twice as often, about 1 in 7 packs.
- After 89 packs without an outfit, the next pack that can hold one has a new one. Packs opened before count. "Odds" says how many it has been.
- Packs that were opened keep what was in them: the new odds have letters of their own in the log, from "z" back, and the old letters keep the old odds.
- Going back to 2.31.0: it doesn't know the new letters, so fix forward once somebody has opened a pack. No database step.
- A film's sound is fetched once.

## 2.31.0 (2026-12-30)
- A card or outfit of yours up close is as large as the screen allows, on a dark ground with a little of its color, without "Yours" above it. It swings in with a flash over its foil, and leans from the first touch.
- The films of Nine Lives and The Sin Pack no longer run on over the card on its own page: "Watch" plays one on the whole screen, then the card comes back with its name, number and foil. Older cards whose picture moves inside the frame still do.
- A large card is drawn with 2 dots for each point where it had 2.5, so that its size costs less.
- Opened from the Home Screen of an iPhone, the game reaches up under the clock, so a film fills the screen from edge to edge. In a browser its bars stay.
- Fixed: the glow behind the rarest cards had no size and was never seen.

## 2.30.0 (2026-12-29)
- One kit for every button (`game/press.css`): lime is the one next step on a screen, white is what is picked, everything else is quiet and dark. Hardcore is violet.
- The board has a big number, "2 of 7", and a black strip with the full width for what Pepper says (`game/screens.css`). The small cats that counted are gone.
- A wrong guess says why (`game/why.js`): the rule it breaks, or the row, column or color that would have no free square left, in a frame. It stays until the next touch, and a tag says what it cost, on a place that covers nothing of the frame. When no life is left, the last board stands beside Pepper. Undo marks what it changed.
- After a win: a row of fifteen treats that fills up, with "Open" when a pack is ready: it shows that pack up close with its price, and after the pack the next level. One piece of news at a time (a place gained, a new picture or a best time before a new way to play), and three buttons: Play, Share, Home. The win opens out of the last Pepper's square, without confetti (`game/moment.js`).
- The Menu has four picture tiles, Treats and Levels are new pages, and Friends shows the first three of this week. Pause has Sound, and says where Home leads.
- Up close a pack has "Open" or "Get treats", "See inside" and "Odds". The words above say how many treats are missing.
- On small phones the time after a win is never behind Pepper, and an outfit's hat stays under it on every screen. Pepper and the number over the board move up when the words need more lines, and are whole or not there. After a pack, "Yours" says how many stars you have and that 30 buy an outfit.
- 1v1 has a page of its own for practice, "Race Pepper", and without an account Practice is the lime button. "Open a pack" on the cards pages is lime only when there is one to open.
- Fixed: a hint asked for right after a mistake takes the mistake's frame and tag away; the lost heart no longer falls over the words on small phones; long names and level numbers fit their buttons; "My cards" stays on the packs page with free packs; Night mode has a short "Auto".
- New tests: `why.mjs`, `answers.cjs`, `journey.cjs`, `moment.cjs`, `screens.cjs`, `kit.cjs`. No server or database change of its own; the release notes of 2.27.0 still count.

## 2.29.2 (2026-12-29)
- Look inside a pack: every card shows its picture. The ones you don't have, rare ones too, are gray and can't be opened. Nothing lies face down any more, only secret cards stay out of the list.
- "Missing" says the names of rare and special cards again.

## 2.29.1 (2026-12-29)
- Look inside a pack: rare cards you don't have are face down too, regular ones you miss are pale once you have a card of that pack, and the line below says how many you have.
- "Missing" hides the names of rare cards, too.

## 2.29.0 (2026-12-29)
- "See inside" on every pack, or a tap on the pack itself: all its cards, the least rare first. Regular and rare ones show their picture, a tick says you have it, and special ones lie face down. "Missing" and a missing card's own page no longer say the name of a special one either.
- The pages of "My cards", of a pack and of a friend's cards hang on the finger the whole way: they lie side by side and the browser moves them (`strip` and `swipe` in `game/album.js`). The next page looks in at the right edge and slides aside once, and a tap on the edge turns the page, too. The screen is no longer written anew for each page.
- The picture behind a rare card as it is pulled is there for Nine Lives and The Sin Pack too. It was looked for in the wrong folder.

## 2.28.0 (2026-12-29)
- "My cards" shows every card you have, 16 a page on a phone, the newest or the rarest first. Before, it showed nine, and the rest only pack by pack. A friend's cards the same.
- A pack grows out of the grid without missed pictures on slow phones: the opening gets ready on the grid, its steps are smaller and further apart, and the backs of the packs are finished pictures (`tools/rear.cjs`, `game/open/a/r*.webp`) instead of being painted on the phone. Only the packs next to the one in front load their large picture.
- A broken sound file no longer ends the opening of a pack early.

## 2.27.0 (2026-12-29)
- Two new packs of 15 treats: **Nine Lives** (66 pieces: 58 cards, nine of them films, and 8 outfits) and **The Sin Pack** (55 pieces: 51 cards, three of them films, and 4 outfits). The other packs keep their lists and their odds. (2.26.0 is the easier start, which is not out.)
- Every card has a new frame without a white border, and 102 rare ones a new painting. How rare a card is, is in what it is made of; no card says it in words any more. Cards tilt, shine and have depth (`game/foil.js`, `owned.js`, `print.js`).
- A film card that is pulled fills the whole screen, with its sound, and settles back into the card. A tap skips it. "Watch" on the card's own page shows it again (`game/cinema.js`).
- Outfits move: light, weather and a place of their own (`game/stage.js`).
- A new way to open packs: tear it with the finger, push the cards away one by one, turn the best one over yourself (`game/open/`).
- Faster: what a card or an outfit needs is counted and printed in a worker (`game/laying.js`), pictures reach the graphics chip in strips, and a film is only sent when it has a new picture.
- The grid of packs and the list in "My cards" fit nine packs on every screen.
- New tools: `tools/nine.py` and `tools/sin.py` lay out the cards of a new pack, `tools/print.cjs` makes the small pictures. After a new card: `node tools/print.cjs`, then `node site/og.mjs`.
- Release: no database step, but the site and the server go out together, because the server opens the packs.

## 2.26.0 (2026-12-29)
- New players learn one thing at a time. Level 1 teaches each rule with its reason and mostly by doing: the color with one square, her row, her column, nobody touching, and then the next color with one free square. A wrong guess there costs nothing and says why. "I know how to play" skips it.
- The first levels are calm: the clock comes with level 6, Maybe with level 7, Find Pepper with level 8. A "?" on levels 2 to 5 opens How to play, which is also in the Menu now. Hints are free on the first ten levels.
- The home screen grows: Cards after level 3 (with a first pack as a present), Daily after 5, Outfits after 8, Friends after 10, Modes after 12. Pepper asks to sign up after level 8 instead of 3.
- Clearer words for everybody: "color" everywhere instead of "patch", hints that give the reason, a wrong guess that says which rule it broke, and How to play pictures that follow the rules.
- Plain words on every screen: "Daily puzzle", "Easy, Medium, Hard", "Leaderboard" and "mistake" are now called the same everywhere. The card shop says what treats and stars are and what they buy, and the leaderboard says in short sentences how points work.
- The Level and Daily pages have a Play button of their own.
- Easier to get around: one Menu button instead of News and More, with How to play, Settings and News first. The Cards page says how many treats you have, and closing the treats or stars page leads back to the packs.
- Who played before, or signs in, keeps every page and tool. Only a save that began with the new Hello has `intro`. The steps are in `game/steps.js`, the test is `tests/first.cjs`. No server or database change.

## 2.25.1 (2026-12-29)
- The 18 cards and outfits that are won by playing have no shared page any more until somebody can win them: 203 pages instead of 221. `WINNABLE` in `game/data.js` turns them on; run `node site/og.mjs` after that. No database step.

## 2.25.0 (2026-12-29)
- Sharing, all of it. A card, an outfit, a finished set or the best new card of a pack goes out with its picture; until now only words went. Secret cards stay secret.
- Every shared link has a page of its own, `/s/<what>`, with its own preview for chat apps, and opens the game right there: the card, the outfit, that day's daily puzzle with the time to beat, the level, Rush, Hardcore, 1v1. Somebody new sees it first and then starts with level 1. Friend links are `/s/friend#code` now; the old ones keep working.
- Share is also in Hardcore, 1v1, "All dressed", the streak, the records and every leaderboard. No picture or text names another player or shows where she was.
- Where a device has no share menu, a sheet of our own shows the picture and the words, to copy or save.
- What is shared is true: a daily played again sends the first try, mistakes are counted, time away from the daily puzzle is the same on every screen, times over an hour look the same everywhere, and a score that is being checked sends no place.
- Fixed: Share on "Today" before the list was there, an error after a double tap, a picture saved with the nickname right after it was switched off, tall hats over the words, and links that threw a running game back a page.
- Release: no database step. `node site/og.mjs` makes the preview pictures again after a card's name, kind or picture changed. Tests: `tests/share-cards.cjs`, `tests/share-scores.cjs`.

## 2.23.4 (2026-12-28)
- What the server asks the database at the same moment now goes there in one request. In 2.23.3 each question opened a connection of its own, and on the live server opening one takes about 6 ms of computing, so after a pause the look at which friends are awake took longer than before (about 59 ms instead of 46).
- New test, `node site/server/together.test.mjs`. No database step.

## 2.23.3 (2026-12-28)
- New boards are made two to eight times faster, and the biggest gain is where it took longest: a 12 by 12 board. They are the same boards as before, square by square.
- The server asks the database for several things at once instead of one after another, so 1v1, hardcore, the daily, packs, friends and finishing a level answer sooner.
- Saving a level no longer gets slower with every level a player has: with 5,000 levels it takes the database about 3 ms instead of 41.
- Release: run the two functions `points_of` and `add_week` from "New prices" in `site/server/schema.sql` on the live database. They give the same numbers as before, so it doesn't matter whether that or the site goes first, and nothing has to be worked out again.

## 2.23.2 (2026-12-28)
- Every mode explains its own rules. "How to play" in Rush spoke of three lives, and a wrong guess that ended a Rush or a Hardcore run recommended a hint, which those modes don't have. Lives, help, prices and these words now come from one table, `game/rules.js`, and the engine plays by the same table.
- The Daily shows the time that counts. Two minutes for a hint or a wrong guess and four for Find Pepper were only added on the leaderboard. Now they are on the clock the moment they are spent, and on the poster, in the calendar, in the records and in what is shared. Days from before count their hints and finds, too. What help costs is as it was, and playing a day again is free.
- No quick tap is lost any more: Start on a page that is still sliding in, "Keep going" right after a tap that brought it up, and "Do it" right after Hint. A double tap still counts as one, and a poster that comes by itself still ignores the first fifth of a second, because that tap was meant for the board.
- Hardcore: the board, the page between two boards and the next board show the same time. The page rounded, so it could be a second ahead.
- New test, `node tests/rules.cjs`.

## 2.23.1 (2026-12-28)
- The Friends poster has two buttons, "Leaderboard" and "1v1", so the leaderboard is always one tap from home. Until now the poster opened 1v1 instead while a friend was awake or had left a race. The poster itself still opens what its note talks about. Children only see "Leaderboard".
- In 1v1, the button "Add a friend" opened the leaderboard. It is called "Leaderboard" now, and "Add a friend" is under More and really asks a friend. Somebody without friends has it the other way round.
- 1v1: without any friend yet, the page says how to add one, instead of "Looking who is up" for ever.

## 2.23.0 (2026-12-28)
- Points decide the leaderboard, with new prices that go by how hard a board is and no longer by its size. A perfect board pays 10 points on levels 1 to 20, 20 up to level 100, 40 up to 1,000 and 60 after that; hard levels pay double, Big quilts three times as much, a daily 40. One wrong guess or one hint leaves half, more leaves nothing. Everything solved before is counted the new way too. The same points share the place.
- A gold paw stays what it was, a perfect board. How many somebody has stands under the name, and Pepper's titles still go by them.
- The home screen says what the next level can bring.
- Release: the last part of `site/server/schema.sql` ("New prices") on the live database first, then the site.

## 2.22.0 (2026-12-28)
- Night mode, on every screen. A phone or computer set to dark shows it by itself, from the first moment. Settings has "Off", "On" and "Like my phone", and Pause has a switch. In Settings, night mode, board styles, bigger text and less motion have a tab of their own, "Look". Each device keeps its own choice.
- The colors of every page go dark, and Pepper sits in front of a round moon in that color, so a black cat still shows at night.
- All six board styles have night colors. For color-blind eyes, patches side by side are at least as far apart as by day (levels 1 to 200). On the quilt, the square of a found Pepper lights up like a window.
- Pictures you share stay in day colors.
- A lost heart stays in its row. Until now its outline jumped to the corner of the screen, black on black.
- New test, `node tests/night.cjs`: both switches, and whether every word on every screen can be read. New screens need their colors in `game/night.css`; the rule is at its top.

## 2.21.0 (2026-12-28)
- Pages instead of long scrolling, on every screen that had it. Tabs on top say what a screen is about, what is under them fits the screen, and a longer list has pages: big arrows at the bottom, or a swipe. How many fit depends on the screen, and nothing gets smaller than a finger or than 15 px. The tab and page you were on stay until you go home.
- My cards: Mine and Missing as before. Newest and Rarest show one page, and Packs is a shelf with every pack, how many you have and how many you still have to find. A pack opens in pages. After an opening, "My cards" shows the new ones first.
- A friend's cards have the same shelf, and tabs for the cards that are new to you and for their outfits.
- Endless fits the screen, too: Pepper makes room for the choices.
- Levels: 50 on a page, fewer on a small phone. The pictures are all on one screen. News shows one update at a time.
- Settings in three tabs: Board, Sound and Help.
- Friend requests are one line each, with Yes and No beside the name. "Who's up?" has tabs, too; without friends it is only practice.
- Not in this update: treats, stars and what is under Account.
- 1v1's list has the friends who can race right now on its first tab: those awake, those who left you a race, and how your own runs ended. The next tab has everybody asleep, to race first.

## 2.20.1 (2026-12-28)
- 1v1: whoever has the game open counts as awake on every page, not only at home, in Friends and on a level. Before, a friend could look asleep while looking at cards or settings, and then no invite was sent.
- An invite arrives within ten seconds instead of twenty.
- A run that a friend has left comes up as an invite, once, on any page but a board. While they are still racing it, a line says so.
- One rule for who is awake, for the list, "Ready?" and Race: whoever was shown as awake gets the invite, also when their phone has just gone dark. Before, Race looked once more and could turn it into a run for later.
- Somebody who wakes up while a friend is on "Ready?" is raced live.

## 2.20.0 (2026-12-28)
- Hardcore: a run of boards that get bigger and harder, on one life. No hints, no Find Pepper, no automatic crosses. The first wrong guess ends the run, and every board can be solved by thinking alone.
- A double tap, a hold and the Pepper tool only pick a square there. "Is she here?" asks once more before it counts, so a slip of the finger never ends a run.
- The clock runs while a board is open and stands still between two boards. A run can wait there until the week ends.
- Hardcore is the fourth entry on the leaderboard: the most boards in one run this week, then the shorter time, with everybody's longest run beside it.
- The server deals every board, keeps the clock and checks each guess. Without an account the same run is played on the device and isn't on the list.
- It has its own band on the Modes page, with the best run so far. From level 35 on, Pepper brings it up after three perfect boards in a row. Each board pays 2 treats, within the daily limit.
- For the release: run the last part of schema.sql (table hardcore) on the live database before the new server goes live.

## 2.19.0 (2026-12-28)
- Every way to play is on one page: Modes, in Rush's place on the home screen. Rush, Endless and 1v1 are a tap each, with your best, your boards, or the name of a friend who is awake. Endless is no longer under More.
- Pepper brings up a mode when a player is ready for it, with one small button after a win: Rush from level 12, Endless from 18, 1v1 from 25 or with the first friend. One a day at most, each no more than twice, and never one that has been tried.
- The first Rush opens with what it is, and the clock waits for Start.
- Leaving an Endless board leads back to Modes, and so does the way back from a 1v1 opened there.

## 2.17.0 (2026-12-28)
- 1v1 with a friend who is asleep. You race first, alone, on one board. When they're back they get the same board and race your run, which comes back guess by guess. The faster one wins, it counts in "You lead 3 to 1", and a win pays 5 treats inside the 60 a day.
- A run waits three days for its answer. After that nobody has won or lost. One run waits for each friend at a time, and its board opens only once.
- The Friends poster says when a friend has left you a race and how your own run ended. Nothing about it shows over a board, and "Not today" hides it.
- Live races are as they were. A friend who has left you a run and is awake can also be raced live.
- The server keeps the runs in a new table, `turns`, which has to be there before the site (last block of `site/server/schema.sql`). A run's time and board stay on the server until the friend's own turn.
- The board of a round is laid out after the page has come to rest, so the countdown starts more smoothly.

## 2.16.0 (2026-12-28)
- Endless goes up to 11 by 11 and 12 by 12. The next board is made while the player still picks, so a big one doesn't keep them waiting.
- "Less motion" in Settings: Pepper and the screens hold still, also in the opening of a pack. Until now only the phone's own setting did that. It goes along with the account.
- A new player's first screen, and links to the game on Google and in messages, say what sets it apart: "No ads. Real players only. Levels that never repeat."
- The name above a 10 by 10 board or bigger is no longer cut off on a phone.
- "How it counts": the headings have their distance to the edge back.
- Last week's result opens from the Friends poster also while a friend is awake.

## 2.15.0 (2026-12-28)
- A new leaderboard. Perfect boards decide: levels and dailies without a wrong guess, a hint or a find. Points stand under each name and break ties. The week's points are the plain sum of every board now, no longer the best 40 levels.
- It says in words how far the next player is ahead and how long the week goes on. Friends have a bar to compare, and those with nothing yet are on the list, too.
- Today shows what was added to a time, and which friends haven't played yet.
- No long scrolling: a page has as many rows as fit, with the best players and those around you first. Arrows lead to the rest.
- "How it counts" is a page of its own, with what each board pays.
- After a board, the poster shows your perfect boards this week and who is next.
- How last week ended among friends, once a week from the Friends poster and any time from the list.
- "Who sees what" and the privacy page say that everybody sees the number of perfect boards on the leaderboard.
- Before the release, run the last part of schema.sql ("Perfect boards decide") on the live database.

## 2.14.0 (2026-12-28)
- A new page for every player. It has five tabs instead of one long page, and a tab fits the screen: You (Pepper in her outfit, three numbers, how far the next title is), Days (the last weeks in paws), Records, Cards (her shelf with cards and outfits) and Friends (your 1v1 scores). Tap a tab, or swipe sideways. The month, every record, and how you find her are one tap further, in tabs too.
- A friend's page has three tabs: their page, the 1v1s between you two with who won the last five, and your numbers side by side.
- Somebody who isn't your friend gets a short page: nickname, outfit, title, levels solved and three favorite cards. Until now everybody saw as much as friends do.
- New: "Who sees what", with a switch so only friends can open your page, and a look at it the way others get it. The privacy page says the same.
- A picture of her to share or save, with your title and numbers, and your nickname only if you want.
- New players see what will fill the page, not a row of zeros. On a computer Pepper stays beside the tabs.
- For the release: run the last line of schema.sql (players.closed) before the new server goes live.

## 2.13.0 (2026-12-28)
- A 1v1 starts with two taps: a friend, then Race. The board you used last is already there, between the two of you. "Change" opens size, difficulty and style with a picture that follows; "Surprise us" shuffles to a random board that you see before you race.
- Ready, asking and the countdown are one page. The board of a round is laid out behind the countdown, so the race begins without a hitch.
- "Who's up?" shows the friends who are awake. Those asleep and the three practice Peppers fold into a line each. Rules and "Not today" are under More.
- The Friends poster leads straight there while a friend is awake.
- Zooming into a pack is smoother: the opening gets ready in smaller steps.

## 2.12.1 (2026-12-28)
- Smoother on screens with 120 pictures a second. Opening a pack, the way back home, the cards, a tap on the board and the end of a board leave the page less to do while something moves. Not every page holds 120 on a slow phone yet.
- From a card back to the album, the card shrinks into its own place.
- The five cards of a pack glide into their places. The time at the end of a board rolls up digit by digit, and petting Pepper, slips, hints and the arrow of the tour glide, too.
- The opening of a pack draws less finely where a fast screen would otherwise stutter.
- The speed test judges each action by itself, no longer together with the page before it.
- A card's film is here before the tap on Next, and a long wardrobe loads only the outfits near the screen.
- Leaderboards that come at once, however many players there are. The database adds up each player's week by itself, in the new table `weeks`. What is the same for everybody is asked for once in ten seconds; the player who looks always sees their own newest points.
- Signing in and other players' pages no longer count through all players to find a place.
- The week's list is the week that is on now, everywhere. Until now, a level finished on Sunday evening in America was missing from it until Monday.

## 2.12.0 (2026-12-28)
- Her outfit shows in more places: on friend requests, each asker's own; on the question when a friend's link is opened; and at the top of Treats, News and Endless.
- Sharing a win, a Rush or your friend link sends a picture along: Pepper in what she wears, with the time or the count and your nickname. It is drawn on the device once a finger is on the button, nothing is uploaded, and it never shows where she was. Where a picture can't be shared the words go alone, as before.
- Some apps keep only the picture, so your friend link is copied as well when it is sent.

## 2.11.0 (2026-12-28)
- With an account, the server opens the packs, makes the cards and grants the wishes, and writes down what was in them before anybody sees it. A phone only has a copy. Nothing a phone sends can take a card or an outfit away, and two phones can't get in each other's way. Opening a pack needs a connection now; without an account packs still open offline.
- A list of everything a player owns, one row for each card and outfit, and a way to give somebody something: a row in `gifts`. It arrives with the next visit, on every device.
- A saved game that has lost levels, best times, dailies or treats never replaces the one on the account. The phone gets back what it lost. An older copy stays for each of the last seven days somebody played.
- Cards stay even if the treats that paid for them went missing.
- The account keeps the board style, the settings of the board, bigger text, the sizes picked for endless and 1v1, and the hidden players. Sound, music and vibration stay with the phone.
- A saved game can be twice as big, enough for about 27,000 levels.
- Signing in and coming back ask the database everything at once instead of one after another.
- After an update, a game that was still open finds its pictures again: an old picture address gives the picture of today.
- New tables `books`, `owned`, `gifts` and `copies`, see the end of site/server/schema.sql: run it on the live database, with its grants, before the release.

## 2.10.1 (2026-12-28)
- An account that looks after the leaderboard can try on every outfit, also the ones that can't be won yet. The switch is on the account page. What it has found, its treats and its stars stay as they are.

## 2.10.0 (2026-12-28)
- A missed day can join the streak again: find it in the calendar, once in seven days. It brings no treats and no place on a list. The calendar marks the day.
- After the daily: days in a row, how the time compares with your usual one, and your place among your friends today.
- The Daily poster says how big today's board is and what kind.
- Finding the last card of a set gets a moment of its own, and packs with every card found say so.
- Dots on the buttons below: today's nap, a pack that is ready, a friend request.
- Everything that is shared carries the link to the game.
- A switch in Settings: only the Pepper button places her.
- The game can go on the home screen, from More, and offers it once to players with an account. It asks the browser to keep the saved game.
- "Something's wrong?" in Settings. It lands on the page that looks after the leaderboard. New table `troubles`, see the end of site/server/schema.sql: run it on the live database before the release.
- "The table" on a friend's page always opens the friends' side.

## 2.9.0 (2026-12-27)
- Levels 201 to 15,200 are new. They come in waves of ten: up to a hard one, a rest, up to a harder one, a rest. The waves rise slowly, from 1.3 times the work of an ordinary 8 by 8 at level 201 to 1.8 at 2,000 and 2 at 5,000, and stay there. Before, they hardly changed up to level 1,700, and the last ones were close to guessing.
- Small boards are back after level 200, and a gentle 11 by 11 comes along about every twenty levels. Only hard levels and the biggest boards need a "what if" step.
- Big quilts: 12 by 12, every fifty levels from level 500 on.
- Treats follow the difficulty. A hard level pays 5 and a Big quilt 12, however it goes and all day long. Other levels pay 1, or 2 without a slip or hint; after ten levels a day they pay 1, and only without a slip or hint. The daily, the 60 a day and everything already earned stay as they are.
- A level solved on the old boards still counts, also when it is sent in later.

## 2.8.1 (2026-12-27)
- A square that is crossed off can't cost a life. A double tap, a hold, the Pepper tool and Enter clear the cross first, and the board says how to place her then.
- Hint and Find Pepper act when the finger lifts. Sliding off the button calls them off.
- Two fingers that move across the board are a pinch and leave no crosses. Tapping fast with two thumbs works as before.
- The right mouse button leaves a paw print and never guesses.
- The first lesson always names the main rule: one in every row, column and color.
- A hint that only repeats what a found Pepper rules out is free, and the hint for the last square says why it is the last one.
- Undo no longer takes away a Pepper that Find Pepper found.
- Who clears the browser but is still signed in gets their game back by itself.
- Signing in with packs opened as a guest says beforehand what happens to them, and the message about packs from two places names the free packs, too.
- The tour's words are whole, the message about seven naps comes when the 60 treats do, and the tile of the next level is there at levels 100, 200, 300 and so on.
- The quickest times count first finds without help only. Secret cards keep their names on the Stars page. The leaderboard starts with Friends for whoever has some.
- Search engines may list the game: a title that says what it is, robots.txt, a site map, and a few words for browsers without scripts. The pictures stay out of image search.

## 2.8.0 (2026-12-27)
- What you own is plain to see. On the home screen, Cards shows your own number and your own cards, and Outfits what she has. Each has a button to look at them and one to find more.
- My cards (the album) has two tabs: Mine, in full color, sorted by newest, rarest or pack, and Missing, with an empty numbered place for every card, what it costs to make and which pack it hides in.
- All outfits: hers are large and in color, those still to find are small shapes below. Trying one on that isn't hers turns the page gray and says so.
- A friend's page opens their cards and outfits, with a tick on what you have too and a tab for what is new to you. Secret cards stay secret.
- Cards that come later into the album no longer load while it slides in, and the row of heads waits until the zoom is over.

## 2.7.1 (2026-12-27)
- A rematch has the same size and difficulty as the race before it, whoever asks.
- A 1v1 ask also reaches a friend who is on a level or an endless board. The board stops and is kept for later. Dailies and Rush are left in peace.
- When a friend says yes, the one who asked hears it and can race them right away.
- Opening the free packs right after signing up through a friend's link no longer loses the friend request.

## 2.7.0 (2026-12-27)
- 1v1: race a friend on the same board at the same moment, best of three. Whoever asks picks the size and how hard it is, and everybody keeps their own board style. A wrong guess stops you for 5 seconds. The winner gets 5 treats, inside the daily limit.
- Practice against Pepper in three moods, without an account.
- "No 1v1s today" keeps the asks away for a day.

## 2.6.0 (2026-12-27)
- Hard levels say so: on the home screen, in the list of levels and on the board. About one level in five is hard, and it pays 3 extra treats, within the 60 a day.
- The first wrong guess takes a fifth of a level's points instead of half. Each one after that halves them, as before. Hints, Find Pepper and the daily cost what they did.
- The rule that two Peppers never touch is on the board at the start of a level, in turn with the one about rows, columns and patches.
- When Pepper is found, the squares touching her can be crossed off by themselves. New players start with it on. For everybody else it stays off until they pick it in Settings, where her row, column and patch can be added, too.
- Undo still works after going Home and coming back to a board, and after closing the game. The tool you picked (Cross, Maybe or Pepper) is still picked, too.
- A double tap or a hold right after a wrong guess always counts. Only a single tap in Pepper mode is still ignored for a moment (0.3 seconds instead of 0.6), so a burst of taps can't cost two lives, and now the board says so.
- Screen readers no longer find the last move of the board before on a new one.

## 2.5.0 (2026-12-27)
- Pepper announces 1v1 races between friends: a screen of its own that shows once, and a line under News. The races themselves come later.

## 2.4.0 (2026-12-27)
- Outfits opens on all of them at once, on one screen: what Pepper wears first, then yours, then those still to find. Tap one and it grows into the big Pepper, and All outfits leads back.
- The grid is whole in its first frame, and while it zooms the page has nothing else to do, so it stays smooth on screens with 120 pictures a second.

## 2.3.1 (2026-12-27)
- Boards and the win screen drop fewer frames on devices without a graphics chip.

## 2.3.0 (2026-12-27)
- The whole game moves now. Pepper breathes, blinks, twitches her ears, watches your finger and dozes off, in every outfit.
- A board sews itself together. A found Pepper jumps into her square and the squares around her light up; a slip breaks a heart; the last one makes them all hop.
- Posters follow your finger, pages arrive piece by piece, cards flip out of the album from where you tapped, and treats fly into their slots.
- A new outfit bounces on, in the same moment as before.
- None of it holds up a tap. With reduced motion switched on, everything stays still, and without a graphics chip Pepper stays a picture.

## 2.2.3 (2026-12-27)
- If part of the game doesn't load at the start, it is fetched again by itself, and after that there is a button to try again.
- Board styles and the next level come up sooner, sound no longer holds up the start, and saving is quicker for players with very many levels.
- The board is a little larger in small windows that are almost square.

## 2.2.2 (2026-12-27)
- A new outfit shows, and moves, right after the tap. The album, levels and calendar open more smoothly, cards and packs sooner.
- The Hint button works again after leaving a board with a hint open.

## 2.2.1 (2026-12-27)
- Smoother on slow phones: the packs, opening one, treats, stars, a single card, outfits that move, and the leaderboard.
- An opening lowers its sharpness when a phone can't keep up, and gets it back once it can.

## 2.2.0 (2026-12-27)
- All packs stand in one grid, by price, with how many of their cards you have. A tap zooms in on one, and "All packs" zooms back out.
- The X on a pack leads back to the card, album page or outfit you came from.

## 2.1.0 (2026-12-27)
- The board is colorful again. Quilt, the new standard board, brings back version 1's fabrics, round patches, plum seams and white crosses. A crossed square keeps its color. The colors moved a little so that neighbours are as far apart for color-blind players as on Clear, and every patch keeps its print.
- Candy, a second new board: the same quilt in louder colors.
- On both, the room around a level is version 1's teal while Pepper wears no outfit.
- Clear, Lights out, Soft and Bright are still there. Players who picked one of the last three keep it. 2.0 saved Clear for everybody, picked or not, so everybody on Clear gets the quilt once and can pick Clear again.

## 2.0.1 (2026-12-27)
- A double tap places Pepper again. It is one step for Undo.
- Sliding across squares crosses them off in every mode, also when the slide starts on Pepper or after a short wait.

## 2.0.0 (2026-12-27)
- The whole game looks new: six posters on the home screen, one swipe apart, and every screen in the same style.
- A new icon for home screens and browser tabs: Pepper's face on orange.
- Four boards to pick from. The new standard one, Clear, has a pattern on every patch, thick borders and colors chosen for color-blind players.
- Packs hold five cards now. There are seven packs, each with its own way to open it, and 172 cards.
- 28 outfits for Pepper, from packs or for stars.
- Treats pay by the day: 15 for the daily nap, 60 more for every seventh one, and up to 60 from levels, endless quilts and Rush. Treats and cards from before stay.
- Every pack brings stars, to pick the outfit or card you want.
- 10 free packs for every account made by January 1, 2027 (Pacific).
- A short tour for players who already know the game, and a letter from Pepper.
- Everything works without a mouse, with a screen reader, with large text and with reduced motion.
- A daily nap that used a hint or the 8-ball counts on the leaderboard again.
- Code: the rules live in engine.js without any page, and each screen has its own file.

## 1.21.0 (2026-12-27)
- PepperDoku can now be built as an iPhone app. It holds the whole game, so levels open without a connection, and it has real taps you can feel, the iPhone's own share sheet, a daily nap reminder you can switch on, and a second copy of your progress in case iOS clears the first. Deleting the app deletes both, so sign up to keep it.
- Report a nickname, or hide a player from your leaderboard. Tap a name to do either. Hidden players can be brought back in Settings.
- The chance of each kind of card is shown next to the chest.
- Before signing up, players say which month and year they were born. Under 13 there is no account and nothing goes on the leaderboard, and the whole game stays open. The month and year are never kept.
- New players pick plain or patterned quilts. The patterns help when some colors look alike.
- In the iPhone app: Game Center, with two leaderboards and 12 achievements.
- Privacy and Support pages, linked from Settings.
- Hiding a player also takes them off your friends, and turns down what they ask.
- A nickname that was taken away can't be picked again.
- Saving a card as a picture no longer says it worked when it didn't.
## 1.20.2 (2026-12-26)
- A letter from Pepper: everyone with an account by the end of January 1 (Pacific time) gets 10 free packs when the new cards come out. She also says so when she asks a new player to join. Both stop by themselves after that day.

## 1.20.1 (2026-12-26)
- A letter from Pepper with a sneak peek of what's coming: a new look, a board that is easier to see with styles to pick from, and packs with new cards and outfits. It only shows pictures. Nothing in the game itself changes yet.

## 1.20.0 (2026-12-26)
- Friends: send somebody your own link, or ask them by nickname or from their page. Nobody gets on your list without your yes, also not by opening your link.
- You can let only people with your link ask, and get a new link when the old one got around.
- Every leaderboard has an Everyone and a Friends side now: this week, today and all time, with your place among your friends.
- A red dot on Leaderboard and a number on My friends show that somebody is waiting for your answer. Saying no or removing a friend is quiet, and they can't ask again unless you ask them.
- Friends see nothing of each other that the leaderboard doesn't already show. Deleting an account takes it off every list.

## 1.18.0 (2026-12-24)
- Looking after the leaderboard: the private page now also reads how each player finds their Peppers, and points out who may be copying answers from somewhere else. It never holds a score back by itself, because a very good player can look unusual too.
- For this the server keeps when and where each Pepper was found, next to the time it already kept.

## 1.16.1 (2026-12-24)
- iPhone: the sheet at the end of a level, and every other one, slides in from below again. In Safari it jumped to the top of the screen first.
- Smallest phones: the prices on the Hint and Find buttons no longer touch, and nicknames on the leaderboard have more room.
- Long nicknames on today's leaderboard end in dots instead of in the middle of a letter.

## 1.16.0 (2026-12-24)
- A new main leaderboard, This week: your best 40 levels and all your dailies, with a fresh start every Monday. Playing well beats playing a lot. The all-time list stays, one tab further.
- Bigger boards are worth more: 30 points for the smallest, 50 for 8 by 8 and 80 for 11 by 11.
- Each hint or wrong guess halves a level's points, and the 8-ball leaves a quarter. A tenth is always left.
- The Hint and Find buttons show what they cost before you press them, and the end of a level shows how many of its points you earned.
- From the daily of December 26, a hint or a wrong guess adds 2 minutes and the 8-ball 4.
- Points already earned stay, also for levels still waiting on a phone to be counted.

## 1.15.0 (2026-12-24)
- The server now fills the chests, so luck is the same for everyone. The cards you already have stay as they are.
- The next 20 chests or more are always on your phone, so they still open without a connection. After that, Pepper needs to be online once to fill new ones.
- Christmas chests end with Christmas for everyone. One opened offline in time still counts when it arrives by January 19.
- A letter from Pepper about levels and points from December 29.

## 1.14.0 (2026-12-24)
- The leaderboard is looked after. An overall score made at a pace no person plays waits until somebody has had a look, as daily times already did. Its player still sees it, with a note that Pepper is double-checking.
- Nicknames that don't belong on the leaderboard can be taken away. The player is then asked for a new one and keeps everything else.

## 1.13.1 (2026-12-24)
- Sign-in emails are protected from scripts. Before a code goes out, the browser shows that a person is using it, without a puzzle to solve or a box to tick.

## 1.13.0 (2026-12-24)
- How you're doing: a page of your own, with a title from Pepper, from Curious Kitten to Chief Nap Inspector, and what she has to say about you. Tap her for another remark.
- A big paw fills up with the levels you solved perfectly at the first go, with no slips, hints or finds. Below it are your totals, your last 14 daily naps and your quickest time for each board size.
- With an account, the button with your name opens it. Without one, it is in Settings.
- Tap a name on the overall leaderboard to see that player's title, paw and totals, and their cards from there. Daily and quickest times stay private.
- Your best Rush score and quickest times are now kept with your account too.

## 1.12.0 (2026-12-24)
- Fairer level scores: the server now notes when a level is opened and checks that there was time to play it. From December 29 a level earns points only when it was opened with a connection.
- Levels still play offline, and the win screen says so when one brings no points. Play it again online and the points count.
- Up to 120 levels a day count for the leaderboard. The rest count the next day.

## 1.11.0 (2026-12-24)
- Pepper asks players without an account to join: once after level 3, with what she would be guarding, and after a chest with a new rare, legendary or shiny card. The card question comes once a day and three times at most, and "Not now" always goes straight on with the game.
- The home button says "Sign up or log in", and so do the leaderboard and the win screen. Playing without an account works as before.

## 1.10.1 (2026-12-24)
- A security check of the whole game, its accounts, cards, scores and server. Times, sign-in, levels waiting to count and card books are better protected.
- Fairer daily times: a normal pace is never held back for being far ahead of the others.
- Fixed: signing out while solved levels were still waiting to count could lose them. They now wait for you to sign in again.
- Fixed: when two card books meet, the one worth more always stays.
- Fixed: asking for the same hint again after starting over no longer costs a second one.
- Today's puzzle is one and the same game, whether you open it from the daily screen or the calendar.

## 1.10.0 (2026-12-24)
- A new treasure chest: painted, gold, with cat ears. Every tap makes it glow and rattle more, the third one bursts it open, and three cards fly out of the light. A rare one already glows before you turn it over.
- New card backs, and a flash of light for legendary and shiny cards.
- Lists now run to the bottom edge of the screen on iPhones.

## 1.9.1 (2026-12-24)
- Pepper's letter about new features now waits for you: she brings it every visit until you open it. Closing her note only puts it away until next time.
- A News button on the home screen opens her latest news whenever you like, with a red dot while there is something you haven't read.

## 1.9.0 (2026-12-24)
- Levels 50 to 200 have new boards that grow in waves: small, quick ones in between and a big one every fifth level. 9x9 at level 50, 10x10 at level 100, and the first 11x11 board at level 200.
- They also need harder reasoning than before, most of all every fifth level. Still one answer each, and never a guess.
- Finished levels, treats, points and best times stay. A board left half done in levels 50 to 200 starts fresh.

## 1.7.1 (2026-12-24)
- Fixed: on iPhones the chest on the cards screen was drawn far too large, over its own button.

## 1.7.0 (2026-12-24)
- Pepper cards: 32 to collect, 24 Classic and 8 Christmas ones, regular, rare and legendary, and each of them also as a rainbow shiny one. The Christmas chest is here until January 6.
- The treats you have left after a level go into your jar. Dailies, full weeks, endless quilts and Rush boards add more. 15 treats open a chest of three cards. Treats from levels you finished before this update count too.
- A shiny card at the latest every 10th chest, a legendary one at the latest every 12th. Doubles turn back into treats, and a missing card can be made from them.
- Tilt a card to see it shine, pick a favorite, and share one as a picture. Tap a name on the overall leaderboard to see that player's cards.

## 1.6.0 (2026-12-23)
- Letters from Pepper: when an update has something new, she brings returning players a letter. Tap anything in it to try it. She never interrupts a game, and the latest letter can be read again from Settings.
- Pepper says hello to new players: she peeks over the menu, asks for a pat and shows them where to play.
- Fixed: Pepper's tail no longer gets cut off while she holds a letter.

## 1.5.0 (2026-12-23)
- Pepper Rush: three minutes, small boards that keep getting harder, five extra seconds for each one you clear. One wrong guess ends the run. Your best stays on this device.
- Pet Pepper: stroke her on the home screen. She purrs for her cheeks, chin and back, and has opinions about her belly and tail.
- Perfect Paws: every Pepper found without a miss, a hint or the 8-ball lights a paw print. With music on, each Pepper you find brings more of the tune in. It replaces the Zoomies combo, so it rewards care instead of speed.
- The game offers music once, after an early win.
- Levels kept for playing offline now survive an update.
- Fixed: the clock no longer runs while the app is hidden during loading.

## 1.4.1 (2026-12-23)
- Fairer dailies: guesses made while signed in can't be replaced by signing out, starting again as a guest and signing back in.

## 1.4.0 (2026-12-23)
- From December 26 the daily puzzle comes from Pepper's server when you open it. It is new every day and can't be looked up ahead of time.
- The server hears each guess as you make it and keeps the time, so a daily leaderboard time is one it has watched. The board still answers at once.
- Everyone gets the same daily turned and coloured their own way.
- Times that look made by a script are held back until they have been checked.
- A new daily needs a connection to open. Once open, it carries on without one, and levels still play offline.

## 1.3.2 (2026-12-23)
- Fixed: a missed day from the calendar keeps its board, time and treats when you leave it.
- Fixed: after a dropped connection, a hint or find is charged once, not twice.
- Sending the same finished levels again no longer uses up the daily limit.
- Deleting an account also clears its open boards from the phone.

## 1.3.1 (2026-12-23)
- Every Pepper on the board, in How to play and in the win run is now painted, to match the rest of the game.
- She closes her eyes happily when you find her.

## 1.3.0 (2026-12-23)
- Levels have to be solved: three wrong guesses end the try, there is no refill, and the board comes back turned and recoloured. A lost endless quilt is replaced by a new one.
- Treats, help, time and mistakes stay with a level when you start over, undo, leave or come back.
- Each try can use one find and three hints. A hint about a wrong cross names the row, not the square.
- Fairer leaderboards: the first solve of a level is the one that counts, guessing earns very little, and time away from the daily counts for up to 5 minutes. The server checks more of each result.
- Nicknames are unique.
- Kinder taps: a quick burst costs one treat at most, the pencil never guesses, and pausing before a drag is not a guess.
- Two open tabs no longer overwrite each other's progress.

## 1.2.2 (2026-12-23)
- The sign-in email has its own design: Pepper carrying the letter, and a big code that is easy to copy.
- If a code can't be emailed, the sign-in screen says so.

## 1.2.1 (2026-12-23)
- Fixed: deleting an account now also removes the email address from the sign-in records.

## 1.2.0 (2026-12-23)
- Accounts: sign in with an emailed code. Levels, points, streak and hints follow you to any phone.
- Overall leaderboard for every level you solve, next to today's and this week's, with its own button on the home screen.
- Ten new Pepper animations and twelve new album pictures.
- Smoother play: the game lowers its own detail when a phone falls behind, and an idle board does no work.
- The version number is shown in Settings.

## 1.1.0 (2026-12-22)
- 15,200 levels that keep getting harder, up from 200.
- Daily leaderboard for today and this week, with times checked on the server.
- Daily screen with a calendar for missed days and a reward for every 7 days in a row.
- "Maybe" pencil for marking squares you are unsure about.

## 1.0.0 (2026-12-22)
- First public version: 200 levels, a daily puzzle, endless mode, hints, the 8-ball, and painted Pepper animations.
- Works offline and can be installed on a phone.
