# PepperDoku

A fast, animated cat logic puzzle starring Pepper. Live at https://pepperdoku.vercel.app

New here? Start with [docs/architecture.md](docs/architecture.md): where everything is and where new things go. [docs/how-to.md](docs/how-to.md) has recipes.

- `game/`: the game itself, plain ES modules with no build step. Serve the folder to play it.
- `site/`: turns the game into the public website (offline support, hashed files, security headers) and holds the server code.
- `app/`: the iPhone app around the same game files. See [app/README.md](app/README.md).
- `tools/`: scripts that make levels, cards and lists, and the check of the layers.
- `store/`: the texts and answers for the App Store.
- `tests/`: `npm run test:node` runs everything that needs no browser (`rules/`, `state/`, the golden files), `npm run test:browser -- name` the tests in Chrome (`browser/`). A push whose message has `[browser]` in it runs all of them on GitHub, side by side. `speed/` and `webkit/` are run by hand: the first lines of each file say how. What tests share is in `lib/`.

Real photos of Pepper are never stored here. The website uses the painted album instead.
See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.
