# How the code is arranged

PepperDoku has no framework and no build step while you work: the browser loads the files in `game/` as they are. `site/build.mjs` makes the public website from the same files.

- [how-to.md](how-to.md): recipes, from "add a setting" to "add a pack"
- [kit.md](kit.md): every ready-made piece for screens

## The layers

A file imports only from its own folder and from folders above it in this table. `npm run check:layers` enforces it, and the website's build stops when it is broken.

| Place in `game/` | What belongs there | What does not |
|---|---|---|
| `config.js`, `art.js` | version, storage names, addresses of pictures | anything that does something |
| `lib/` | small helpers any program could use: dates, numbers, colors | a word about cats or packs |
| `data/` | lists: levels, pieces, packs, inks, news | decisions |
| `rules/` | what the game decides: board logic, points, prices, packs. The server uses it, too | the page, the saved game |
| `platform/` | the browser, the phone, the iPhone app | |
| `sound/`, `graphics/` | making sound, drawing with WebGL and canvas | knowing what the player has |
| `state/` | the saved game, the collection, the account, calls to the server | making elements |
| `ui/` | the kit: screens, sheets, tabs, buttons, fitted text, styles for all | anything only one screen needs |
| `motion/` | springs and movement | |
| `parts/` | pieces of this game that two or more screens use | a piece with one user |
| `board/` | the puzzle board: drawing, touch, words | |
| `screens/<area>/` | one folder for each area, with its script, styles and motion | importing another area |
| `start/`, `main.js`, `screens/routes.js` | putting it all together | rules |

The server is arranged the same way: `site/server/<subject>/` with shared helpers in `site/server/lib/`. It may import `config.js`, `art.js`, `lib/`, `data/` and `rules/` from the game, so both sides always agree on a rule.

## Where do I put it?

1. Is it a fixed number, name or list? `data/`, or `config.js` for names of storage and addresses. A number that belongs to one rule stays beside that rule, with a name and its unit.
2. Does it decide something, without looking at the page or the save? `rules/`.
3. Does it read or change what a player has? `state/`.
4. Does a second screen need it? Without game words: `ui/` or `lib/`. With them: `parts/`.
5. Otherwise it stays in the folder of its screen.

Move a thing up when its second user arrives, not before, and never copy it.

## How a screen works

A screen registers a function in `VIEW` (`ui/open-screen.js`) that returns its color, words, buttons and wiring. `screens/routes.js` says which file makes which screen, so it is only loaded when somebody goes there. Everybody else opens it by name: `openScreen('album')`. That is why areas never import each other.

## The rules, and what taught us each one

| Rule | What happened without it |
|---|---|
| One rule, one file, and the test imports that file | "May she ask you to sign up?" was written twice, and the test checked the copy nobody used |
| A helper leaves the screen it was born in once a second screen needs it | General helpers lived in the sign-in screen, so other screens depended on signing in |
| A name says what it is | Files had names like `hear.js` and `feel.js`, and the same helper was written again because nobody found the first one |
| A number that two screens use gets a name in `data/` | The place of the Friends poster was written down in five files, as plain numbers in more, and the album was opened with `-4` |
| At most 420 lines for a script and 520 for a style sheet | One file reached 2,491 lines |
| A missing file stops the build | One missing file switched off all movement, and only a warning said so |
| At most 210 KB of scripts at the start | One careless import, or cutting files into too many pieces, makes the first visit slower |
| Lists that saves count on only grow at the end | What somebody owns is worked out again from the lists at every start |
| Packs of the past know only the things that were out then (`LAST_THINGS` in `old-dealing.js`, `things` in `PACK_CONTENTS`) | A new card in an old pack would change what was in every pack opened before. `tests/golden-packs.mjs` tries it |
| A bug gets a test that fails without the fix | Tabs covered the top of five pages for weeks, and no test looked there |

## The checks

`npm run check` takes seconds: style, lint, layers and length, repeats, leftovers. `npm run test:node` takes about a minute. Both run on every push, together with a build (`.github/workflows/checks.yml`).

`npm run test:browser` takes over an hour and is for the day before a release. While you work, run only what you touched: `npm run test:browser -- play`. `tests/looks.cjs` compares how every screen looks before and after a change.

**Golden tests** (`tests/golden-*.mjs`) hold fingerprints of boards, packs and drawings. When one fails after code was only moved or tidied, the code is wrong, never the fingerprint.

## Speed rules

- No `:has()` on or above a screen, and no `[hidden] *`: the browser then styles everything again at each change.
- Springs go through `motion/`, so they also run on iPhones and stop for people who want less motion.
- The size and colors of the board are set on `#board`, not higher up.
- What a player does not need in the first second loads later.

## Names that stay short on purpose

`E` is the game's engine, `E.S` the saved game and `E.G` the open board. The fields inside, screen ids, mode letters and the letters in the pack log are in players' saves and links, so they keep their names for good.
