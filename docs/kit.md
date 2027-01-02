# The kit: what there is for every screen

Look here before you write something new. Paths are in `game/`. The comment above each function in its file says more, and wins where the two differ.

### ui/after-paint.js
Work that a tap doesn't have to wait for.
- `afterPaint(work)` — Runs `work` after the next picture is on the glass.

### ui/app-element.js
The element the whole game is in, and the names of its colors. Nothing is above this file but lib/.
- `app` — #app: every screen, the sheet and the toast are in it. Sizes of the game are its sizes, not the window's.
- `pager` — The row of posters on the home screen.
- `inkColor(ink)` — A color as CSS understands it. ink: the name of one in tokens.css ('tomato'), or a color that is ready to use ('#8fb0ff', 'var(--k)').

### ui/ask.js
Questions before something that is hard to take back.
- `askFirst(title, text, yes, no, act, look = '')` — A question with one answer that takes a moment. What goes wrong is said in the sheet, which stays. title, text: HTML. yes, no: the words on the buttons. act: what "yes" does; it closes the sheet itself, or opens another screen. look: a class for the button that does it, 'sure' for what can't be taken back
- `isSecondTap(button, words, label = button)` — For a button that takes something away: the first tap only changes its words, the second one counts. True at the second.

### ui/behind-sheet.js
What a sheet does to the page behind it: nothing there can be reached, and the window around the game goes dark.
- `updateBehindSheet()` — After a sheet came or went. Only the screen under it is inert; one that is away is hidden, which is enough. Changing it styles every element in it anew, so that is never done while a finger waits.

### ui/buttons.js
The row of buttons at the bottom of a screen. A screen lists them: [text, what it does, class]. class: 'go' the main one, 'off' can't be pressed now, 'sel' is picked.
- `buttonRow(buttons)` — The row as HTML. wireButtons() makes it work.
- `wireButtons(screen, buttons)` — What each button of a screen's row does. It gets the button.
- `swapButtons(screen, buttons)` — Other buttons on a screen that stays. The ones that are there are only taken away when the words are others; another class alone changes nothing.
- `onEach(inside, selector, onPress)` — onPress(element, i) for a tap on each element in `inside` that fits the selector.

### ui/current-screen.js
Which screen is in front. It has a file of its own because nearly all of the kit asks, and only show-screen.js changes it.
- `currentScreen` — The <section> in front; its id is the screen's name. It changes: always read it through the import, never keep a copy from the start.
- `isOpen(name)` — Is this screen in front?
- `setCurrentScreen(screen)` — Only for show-screen.js.

### ui/device-share.js
The device's own share sheet: whether there is one, and what it takes.
- `PICTURE_NAME` — What a shared picture is called.
- `canSend(data = { text: 'PepperDoku' })` — Can this browser send that? Without data: anything at all?
- `canSharePictures()` — Whether a picture can go into this device's own share sheet.
- `sendFromBrowser(text, picture)` — Opens the browser's share sheet: with the picture, or only the words when it doesn't take that. picture: a Blob, or null

### ui/display-mode.js
What kind of display this is, and whether things may move on it.
- `landscape` — A phone on its side: the picture on the left, the words and buttons on the right. The same query as in the style sheets.
- `wideWindow` — A computer, with room around the game.
- `calm` — Less motion: the phone asks for it, or the player switched it on in Settings. Used like the answer of matchMedia(). Style sheets have the class .calm for it.
- `applyCalm()` — Looks at the setting again, and tells the style sheets and whoever listens to `calm` when it is another one.

### ui/home-slot.js
The home screen's own functions, for the kit, which can't import a screen. home.js hands them over when it loads.
- `registerHome(functions)` — functions: { home(i), posters(), dress() }, see below.
- `showHome(poster)` — Brings home to the front. Only for goHome(), which also closes what is open.
- `refreshHome()` — Posters with today's facts.
- `dressHome()` — Home after Pepper changed clothes. Use pepperChangedClothes() in parts/pepper-pictures.js, which also changes the rest.

### ui/icons.js
The small drawings that screens share, as HTML. A drawing that only one screen has stays with that screen. Where a caller needs a class on one, it puts it in itself: HEART.replace('<svg', '<svg class="gone"').
- `CLOSE` — The cross of a button that closes.
- `HEART` — A heart: lives, and friends.
- `FISH` — A fish, the money of the game.
- `PAW` — Pepper's paw: in front of the lines of a list, on the calendar.
- `pageArrow(way)` — The arrow to another page. way: -1 points left, 1 right.
- `sevenNaps(found)` — The seven naps of the daily, `found` of them in color.

### ui/last-touch.js
When somebody last touched the screen: a game that lies open unused needn't ask the server for anything.
- `sinceTouch()` — How many milliseconds ago the last finger came down.

### ui/letter-widths.js
How wide every letter of the game's font is, so text can be fitted by arithmetic, without asking the page.
- `textWidths(text)` — The widths of a text at 1 px, for font-stretch 50, 100 and 150.
- `textWidth(text, stretch)` — How wide a text is at 1 px and this font-stretch, in percent up to 100.

### ui/motion-slot.js
Where the kit meets motion/. That folder comes later than the first screen, or never for somebody who asked for less motion, and every screen works without it.
- `moves` — motion/motion.js puts its functions in here. While `on` is false none of them may be called. Never replace this object, everybody holds on to it. on                     is motion there, and wanted? set(on)                switches it enter(to, from, back)  one screen takes the place of another; gives the animation sheet(panel)           a sheet came up ended(screen)          the poster after a board is there opening, win           the last Pepper's square opens into that poster land, hop              on the board: the squares arrive, Pepper jumps dress, toss            another outfit, the next card rest(), wake()         Pepper stops breathing, and goes on

### ui/name-fit.js
Names in a narrow place: nicknames and cards, where one word can be as wide as fourteen W.
- `fitNames(inside = currentScreen, like)` — Fits every name in `inside`. First all reads, then all writes. like: a name in a row of the table that is on the screen already, so that new rows needn't be laid out to be measured

### ui/night-mode.js
Night mode: every screen on dark ground, with a lit moon behind Pepper. The colors are in night.css, those of the boards in board-look.js, which hears of it from board-view.js. night.css is one @media rule that asks the phone, and other files may have one, too. With a pick of the player's own, that question is replaced by yes or no in all of them.
- `night()` — Whether it is night in the game right now.
- `onNight(fn)` — fn(on) whenever that changes, whether the player or the phone did it.
- `setNight(v, first)` — What the player picked: 'on', 'off' or 'phone', like the phone.
- `flipped()` — The switch on the pause sheet. Back to what the phone says means: like the phone again.

### ui/open-screen.js
Screens by name: opening one, going back, going home. Every screen but home, the board and the opening of a pack has one shape, a poster with a black slab.  A screen registers itself:  VIEW.name = (...args) => ({ ink, cls, title, note, back, body, acts, wire }) ink     color of the screen                       title, note, body   HTML: anything a player typed goes through escapeHtml() first cls     more classes for its section              acts                its buttons, see buttons.js back    what the corner button does. Without it: to the page this one was opened from. null: there is no way back start   where it leads without `back` when no page opened this one, after a board for example. Without it: home once    true: nobody comes back to it from the page it opens, like a present or a result wire    (section) => ... once it is in the page   keep                true: when the screen is open already its body stays, only the rest is new and opens with openScreen('name', ...args). screens/routes.js has to know which module makes it.  `body` is wrapped in <div class="in">. Upright that wrapper isn't there (display: contents); on a phone on its side it is the left panel, a container of its own with --slab: 0, and the slab and buttons stand beside it. So size art with cqw and cqh, and it fits both.
- `VIEW` — Every screen that was loaded: name -> the function that describes it.
- `setBack(id, goThere)` — Where back leads from a screen that openScreen() doesn't make: the board, the poster after it and the like. null: nowhere.
- `isOnTrail(id)` — Was this page opened on the way here?
- `nowShows(id, ...args)` — The open page shows something else without having been opened anew, like another month: who comes back to it opens it with these.
- `toPageBefore(start)` — To the page this one was opened from, past the forms and presents in between. start: see `start` above.
- `goBack()` — What the corner button, Escape and the phone's back gesture do: closes a sheet first, then leaves the screen. False when there is nothing to go back to.
- `startTrip()` — Another screen opens by hand: whatever is still loading may not open over it any more.
- `goHome(poster)` — The posters. poster: that one, from POSTER in data/numbered-places.js. Without it, the one that was there.
- `openScreen(id, ...args)` — Opens VIEW[id](...args) and returns its section. When its module is still on the way it returns a promise of that. Null when there is nothing to show.
- `focusTitle(title)` — Puts the focus on the title of a new screen once that has been drawn, so the tap doesn't wait for it.

### ui/pages.js
Pages instead of a long list: what is on a screen fits it, and arrows or a finger lead to the next page.
- `roomOnScreen(top = 0, hasButtons = true)` — The room a screen has under what is on top of it, [width, height] in px, without asking the page. top: how high that is. hasButtons: whether it has buttons
- `turnPage(openAgain, from = 0)` — Another tab, order or page of the same screen. openAgain() opens it, and the finger or the keyboard stays on the button it was on. from: see glideIn().
- `pageButtons(page, pages, openPage, ...between)` — The buttons of a page that is one of several: an arrow at each side, and what else there is between them. Only `between` when there is one page. page: counts from 0. openPage(page) opens another one
- `swipePages(screen, page, pages, openPage)` — The same by swiping over the page, the element .pg.
- `pageInWords(page, pages)` — " Page 2 of 5.", for the end of a note. Nothing when there is one page.

### ui/press-button.js
A button that asks the server for something: quiet while it waits, and a mistake is said at the top of the screen.
- `sayError(error)` — Says in words what went wrong, for anything a request threw.
- `isOff(button)` — Whether the button takes no taps just now.
- `pressButton(button, work)` — Runs `work` for a button that was pressed. Another press does nothing until it is over.

### ui/pressed-look.js
The look of a pressed button, class .down, in the very frame the finger lands: :active comes up to a tenth of a second later on a touch screen, or not at all after a quick tap.
- `showPressed(button)` — A finger came down on this button or link, or on none.

### ui/printed-marks.js
The marks that style sheets print as backgrounds: crosses, a heart, a tick, a paw. They are set on #app as variables when this file loads.

### ui/screen-loader.js
Modules that the home screen doesn't need, loaded when somebody asks for them by name. Which there are stands in screens/routes.js, and main.js hands that list over: the kit itself knows no screen.
- `useRoutes(list)` — The list from screens/routes.js. Once, before anything is loaded.
- `moduleOfScreen(id)` — The module that makes a screen, by its name in routes.js.
- `isScreen(id)` — Is there a screen called that?
- `loadModule(name)` — The module with this name in routes.js, loaded once. Rejects when it can't be reached, and the next call tries again.
- `homeSaysItWaits()` — Play on home says by itself that it waits: see board() in home.js.
- `loadForPlayer(name)` — loadModule() for something a player pressed: says so when it takes long or fails, and then resolves to null.

### ui/settled.js
When a new screen lies still. What a server answers waits for that: new rows in a page that still slides make it stutter.
- `frames(count)` — Resolves after `count` more pictures have been drawn, and at the start of the one after them.
- `settled()` — Resolves when the screen and everything on it lies still, and the one under it is away.

### ui/share-links.js
Addresses that players send each other.
- `siteAddress()` — The game's own address, with a slash at the end.
- `shareLink(to = '')` — The address of something in the game: 'snow' (a card or an outfit), 'daily#2026-12-28.102', 'level#342.68', 'rush#12'; the game itself without it. Each has a page of its own with a preview, made by the website's build, that opens the game right there (see shared-link.js).

### ui/share-sheet.js
Our own sheet for sharing, where the device has none: everything to take along by hand.
- `openShareSheet(text, picture)` — Opens it. text: words with their link. picture(): makes the picture, a Blob or null. Returns 'menu', see share().

### ui/share.js
Sharing words, a link and a picture: one way for the whole game.
- `share(text, { to = '', picture } = {})` — The phone's own share sheet where there is one. Everywhere else, and when that one says no, a sheet of ours: copy, save, look at it. to: what the link opens, see shareLink(); words that have a link already keep it. picture(): makes the picture, a Blob or null, and keeps it. Resolves to 'sent', 'closed' or 'menu' (our sheet is up).

### ui/sheet.js
A sheet: rows from the bottom edge, over the screen that is there.
- `onSheet(listener)` — listener() when a sheet comes up over a screen.
- `isSheetOpen()` — Is a sheet up?
- `openSheet(html, wire = {}, { ink, shut: leave, back } = {})` — Opens a sheet, or puts something else in the one that is there. Returns its panel. html: needs an <h2> or a row, which names it for screen readers. Anything a player typed goes through escapeHtml() first. wire: { name: button => ... } for every element with data-a="name" options.ink: another color over the screen behind it. options.shut: runs when it is left by Escape, back or a tap outside options.back: what the phone's back does, when it isn't to close the sheet
- `closeSheet()` — Closes the sheet, when there is one: after an answer, or because another screen opens.
- `leaveSheet()` — Closes it without an answer: by Escape, back or a tap outside. A sheet that asks something can hear that, see options.shut.
- `backFromSheet()` — The phone's back gesture on a sheet.
- `sheetHead(title)` — A large heading with an X beside it. The X is called 'close' in `wire`.
- `sheetRow(name, text, note = '', className = '')` — A row to press. name: for `wire`. note: small, at its end. className: 'go' the main one, 'quiet', 'sure' for what can't be undone, 'sm' lower
- `sheetSwitch(name, text, isOn = E.S.set[name])` — A switch. isOn: when it isn't a setting of the saved game with this name.

### ui/show-screen.js
One screen takes the place of another: a flat sheet of the next color slams over the last. What is on a screen doesn't matter here, see open-screen.js.
- `skipStart(animation, ms = 16)` — The first moments of a movement look the same as standing still. They are skipped, so the first picture after a tap has already moved.
- `onShow(listener, atOnce)` — listener(id, was) after every change of screen, once it has been drawn. atOnce: before that, in the same frame.
- `colorAround(ink)` — On a computer the page around the game takes the color of the screen, so a poster fills the window. See .around in the style sheets.
- `fitWindow(screen)` — A long page takes the whole window of a computer, see "On a computer" in long-page.css.
- `showScreen(id, back, isNew)` — Brings a screen that is in the page to the front. To make one and open it, use openScreen(). back: it comes from above. isNew: its words are new, so its slab may have to grow
- `wipeAway(color, putUnder)` — The color of the screen that was there leaves upwards, over whatever putUnder() puts underneath.

### ui/slab-height.js
With large text the black slab grows until its note fits.
- `growSlab(screen)` — Makes the slab as high as its note needs. True when it had to grow.

### ui/swipe.js
A finger that goes sideways, and what it brings.
- `onSwipe(element, onTurn)` — onTurn(1) for the next one, onTurn(-1) for the one before.
- `glideIn(element, from)` — What is new comes from the side it lies on. from: 1 the right, -1 the left, 0 from nowhere.

### ui/tabs.js
One row of tabs on top says what this is about, a second row (.seg) only orders it, and what is under them fits the screen. Two kinds. tabRow() and onTabs(): a tap opens the screen anew. tabPanels() and wireTabPanels(): every panel is in the page from the start, and a tap only shows one.
- `tabsHeight()` — How high a row of tabs is, in px: --tab in styles/tabs.css.
- `tabRow(tabs, open, label)` — tabs: [name, ink, count]. The open one has the color of what is under it. label: what they are about, for screen readers
- `onTabs(inside, openTab)` — openTab(i) after a tap on another tab, or the arrow keys.
- `rememberTab(key, i)` — Which tab is open the next time tabPanels(key) is made.
- `tabPanels(key, tabs)` — tabs: [name, ink, HTML]; one without HTML is left out. key: whose tabs. Its first word is the start of their ids.
- `wireTabPanels(screen, onOpen)` — Makes them work: a tap, the arrow keys, or a finger that goes sideways. onOpen(i) after each change.

### ui/taps.js
No tap is lost. While a screen slides in, a tap waits until it lies still and then presses what is there. Only two kinds are left out: the second tap of a double tap, and a tap in the first moment of a screen that came by itself, which was meant for the one before.
- `holdTaps(ms = 0)` — Something else is in front from now on, and it takes `ms` to arrive.
- `untilStill()` — How many ms until what is in front lies still.
- `noteTap(event)` — A tap that itself brings up the next screen, before the click of it: that screen is no surprise.
- `isDoubleTap(event, before)` — Is this tap so close to `before` ({ t, x, y }) in time and place that the two are one double tap?

### ui/text-fit.js
Text that fills its box: the width of the letters first, then a small squash. Done by arithmetic, see letter-widths.js: one read of the box, one write, and no layout in between.
- `fitText(box, text, size)` — Fits the text of a .fit box to that box. text: another one than it has. size: [width, height] of the box, when they are known.
- `fitTitle(title, text)` — Fits a slab's title. text: another one than it has.
- `titleStretches(title, texts)` — The font-stretch that title would get for each of these texts, with one look at its box.
- `fitScreen(screen = currentScreen, isNew)` — Every .fit, title and name inside `screen`: first all reads, then all writes. isNew: a new screen, whose slab may have to grow for its note. That is looked at first, so that it costs no layout of its own.
- `makeRoomForNote(screen, onlySlab)` — After the note in a slab has changed. onlySlab: nothing else on the screen depends on how high the slab is.

### ui/text-size.js
Bigger text: the phone's own setting, or the switch in Settings.
- `applyTextSize()` — Looks at both again. Every size of text that is read is written calc(17px * var(--tx)) in the style sheets. Returns that number, 1 to 2.
- `textSize()` — The number set above, without asking the page.
- `scaled(length)` — A length that grows with the text.

### ui/toast.js
The line at the top that goes by itself.
- `toast(text, ms = STAYS)` — Says something in a line at the top. ms: how long it stays, 0 until the next one. An empty text takes it away.
- `isToast(text)` — Does that line still say this? Then whoever put it there may take it away.

### ui/touch-feel.js
What you feel and hear when you press something.
- `feel(kind, heard)` — kind: selection (one of several), light (a button), success, error or warning. heard: with its sound, too.

### ui/window-size.js
The window changed: turned, resized, the keyboard, text of another size.
- `onResize(listener)` — listener() after the window changed size and the text in front was fitted, before the next frame.

### parts/pepper-pictures.js
Pepper's pictures as HTML: in what she wears, or in one of her poses.
- `outfitWorn()` — The id of the outfit she wears, 'none' without one.
- `poseAddress(pose)` — The address of a pose: curl, sit, sit2, run, run2, party, yarn, wave, box, mail, puzzled, shy.
- `outfitAddress(id = outfitWorn())` — The address of her in an outfit: the big picture.
- `headAddress(id = outfitWorn())` — And of her head, for lists, the calendar and the board.
- `pepperChangedClothes()` — After she changed clothes: her head on the board and the calendar, and the posters on home.
- `pepperInOutfit(id = outfitWorn(), className = '')` — Pepper in an outfit. Her eyes are in the same place in every picture. className: more classes
- `placedPicture(address, ratio, width, left, bottom)` — A picture at a place of its own. ratio: '1000/1093'. width, left and bottom: CSS lengths
- `pepperInPose(pose, width, y, x = 50)` — A pose at the top of a page. width in cqw, y: how far down, x: where across, in percent
- `pepperOnTop(...pose)` — The picture at the top of a page: her in what she wears, or in a pose (see pepperInPose) while she wears nothing.
- `pepperCheering(up = 52)` — She cheers. up: px she stands higher in an outfit
- `ABOVE_CHEERING` — How high the number stands over her: `numb` of endPoster().

### parts/end-poster.js
The poster after a board, a Rush or a new outfit: one big word or number, Pepper, and what to do next.
- `endPoster({ ink, big, art, numb, word, note, go, main = 'Play', tabs = [], extra = '', back, lift = 0, })` — Shows it, and returns its section. big: the word or number. art: Pepper, see pepperCheering(). numb: how high the number stands, a CSS length. word, note: for the slab. main, go: the big button, and a tap anywhere. tabs: more buttons. extra: HTML at the bottom of the poster. lift: how many px `extra` takes, so Pepper stands above it. back: what back does, see setBack()

## More shared parts

- `parts/card/card-button.js`: The one button on a large card that makes it do its thing: "Watch" on a film card, or what a finger card does.
- `parts/card/card-face.js`: What a card looks like while it lies still: its picture, the marks that say how rare it is, and the words for that.
- `parts/card/card-films.js`: The films and songs of cards, fetched before they are needed.
- `parts/card/card-lists.js`: The cards and outfits, sorted the way the screens ask for them.
- `parts/card/card-title.js`: The name of a card in the black bar: one that is too long even in its narrowest letters gets smaller.
- `parts/card/card-touch.js`: A finger on a large, living card: it tilts the card and is a lamp on its foil. A tap turns it over, a flick brings the next one.
- `parts/card/film-on-card.js`: The film of a card: it fades in over the painting, and "Watch" shows it on the whole screen.
- `parts/card/live-card.js`: A large card that lives: foil that answers to the light, depth, what moves in the painting, and its film. Drawn by the graphics chip (graphics/owned-card.js).
- `parts/card/next-card.js`: Fetches what the next card needs while somebody looks at this one, so that it is there when they ask for it.
- `parts/card/share-card.js`: Sharing a card, an outfit or a whole pack: the picture, the words and the link that go together.
- `parts/card/wish-sheet.js`: Stars buy any piece that is missing: the question before it, and what comes after.
- `parts/form-step.js`: A step with a form, as in signing up: a big word, Pepper, a white field to type in, and what went wrong above it.
- `parts/go-sign-up.js`: The way to sign up, from a screen that doesn't have that part of the game loaded yet.
- `parts/install-sheet.js`: The game on the home screen: whether this browser can put it there, and the card that says how.
- `parts/invite-friend.js`: The sheet for adding a friend: the player's own link, or somebody's nickname.
- `parts/join.js`: Joining: who is signed in, the way through signing up or in and what comes after it, and when Pepper asks a player to do it.
- `parts/mode-list.js`: The other ways to play, side by side on the Modes poster, and how Pepper brings each one up: with one small button after a win, when a player is ready for it.
- `parts/mode-pieces.js`: What 1v1 and Hardcore have in common: both are played against a clock of the server's, and only who is signed in is on a list.
- `parts/open-news.js`: What a line of the news opens. The News page and the letter both have such lines; what can stand there is explained in data/news-list.js.
- `parts/open-player.js`: Opening a player's page from anywhere: from the lists, from a friend's name, from a race. The page itself is in screens/profile/.
- `parts/page-head.js`: The colored head many pages begin with: one large word, and Pepper beside it. Styles: .acchead and .hero.
- `parts/pet-pepper.js`: Petting Pepper on the home screen: hold her, or stroke up and down. Sideways still swipes to the next poster.
- `parts/share-picture.js`: The picture that goes along when somebody shares: Pepper in what she wears, or a card, under a big word, and who sends it.
- `parts/treat-row.js`: The way from one board to the next: the row of treats, the one piece of news after a win, and what Pepper still has to tell.
