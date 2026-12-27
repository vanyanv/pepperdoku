# PepperDoku

A fast, animated cat logic puzzle starring Pepper. Live at https://pepperdoku.vercel.app

- `game/`: the game itself, plain ES modules with no build step. Serve the folder to play it.
- `site/`: turns the game into the public website (offline support, hashed files, security headers) and holds the server code.
- `app/`: the iPhone app around the same game files. See [app/README.md](app/README.md).
- `store/`: the texts and answers for the App Store.
- `tests/`: browser tests.

Real photos of Pepper are never stored here. The website uses the painted album instead.
See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.
