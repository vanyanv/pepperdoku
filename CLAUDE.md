# PepperDoku, for coding agents

Read [docs/architecture.md](docs/architecture.md) before changing code, [docs/how-to.md](docs/how-to.md) for the recipe of your change, and look in [docs/kit.md](docs/kit.md) before writing a new helper.

- Search before you write: a second copy of a function is a bug. Shared by two screens: `game/parts/` or `game/ui/`. A rule: `game/rules/`. A list: `game/data/`.
- Areas in `game/screens/` never import each other. Ask by name: `openScreen('album')`.
- Before every commit: `npm run format`, `npm run check`, `npm run test:node`. Then the browser tests of what you touched: `npm run test:browser -- <name>`.
- Never rename saved fields, ids, mode letters or anything the server answers. `PIECES` and `PACK_CONTENTS` only grow at the end. Never adjust a golden test to make it pass.
- This repository is public: no real photos, secrets, e-mail addresses or private notes.
- A release is the owner's decision. Pushing a branch is not a release.
