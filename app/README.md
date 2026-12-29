# PepperDoku for iPhone

The same game files as the website, packed inside an iPhone app with [Capacitor](https://capacitorjs.com). The app plays offline and talks to the website only for accounts, dailies, packs and the leaderboard.

- The app's id is in one place: `appId` in `capacitor.config.json`.
- The version comes from `VERSION` in `game/engine.js`.
- Nothing you change in `www/` or `ios/App/App/public/` lasts. Change `game/` and run `npm run sync`.

## Play it on your own iPhone

A free Apple account is enough. You need a Mac.

1. Install **Xcode 27** from the Mac App Store and open it once, so it can finish setting itself up. If it offers to download iOS, say yes.
2. Install **Node.js 24** or newer from [nodejs.org](https://nodejs.org).
3. Open the Terminal app, go to the PepperDoku folder (type `cd `, drag the folder into the window, press Return), then run these lines one at a time:

       cd site && npm ci
       cd ../app && npm ci
       npm run sync
       npm run open

   Xcode opens with the project. The first time, wait until it has fetched its packages (top of the window).
4. In Xcode's menu choose **Xcode > Settings > Accounts** and add your Apple account.
5. Click the blue **App** at the top of the left column, then **Signing & Capabilities**, and pick your name under **Team**.
6. Connect the iPhone with a cable and tap **Trust** on it. Pick the iPhone at the top of the Xcode window and press the round **Play** button.
7. The iPhone may ask for two things, once:
   - **Settings > Privacy & Security > Developer Mode**: turn it on and let the phone restart.
   - **Settings > General > VPN & Device Management**: tap your account and trust it.

   Then press Play in Xcode again.

With a free account the app stops opening after 7 days. Press Play again to renew it. This test copy has `.dev` at the end of its id, so it sits next to the real app and has its own progress. Apple keeps Game Center and age ranges for paid accounts, so this copy leaves them out: only Release builds ask for them (`ios/App/App/Release.entitlements`).

After changing the game, run `npm run sync` in `app` and press Play again.

## Send it to TestFlight

This needs the paid Apple Developer Program. Do this first, once:

1. At [developer.apple.com/account](https://developer.apple.com/account), under **Identifiers**, add an App ID with the bundle id `app.vercel.pepperdoku`, and make sure **Game Center** and **Declared Age Range** are ticked in its list of capabilities.
2. At [appstoreconnect.apple.com](https://appstoreconnect.apple.com), under **Apps**, add a new iOS app with that id.

Then pick one way and stay with it. Both number their builds, and Apple refuses a number that is not higher than the last one for the same version.

### The easy way: from Xcode, with no secrets

1. Run `npm run sync` in `app`, then `npm run open`.
2. Under **Signing & Capabilities**, pick the paid team.
3. In `Pepper.xcconfig` (left column), raise `CURRENT_PROJECT_VERSION` by 1.
4. Next to the Play button pick **Any iOS Device**, then choose **Product > Archive**.
5. In the window that opens choose **Distribute App > App Store Connect**.

### The automatic way: from GitHub

**Protect it.** In the GitHub repository open **Settings > Environments**, add one named `app-store`, tick **Required reviewers** with yourself, and under **Deployment branches** allow only `main`. Do this before adding any secret.

**Collect these**, and add each one inside that environment with **Add environment secret**:

| Secret | What it is |
| --- | --- |
| `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` | App Store Connect > **Users and Access > Integrations > Team Keys**. Make a key with the **App Manager** role. Copy its Key ID and the Issuer ID, download the `.p8` file (Apple lets you do that only once), open it in TextEdit and copy all of its text. |
| `DIST_CERT_P12`, `DIST_CERT_PASSWORD` | Xcode > **Settings > Accounts > Manage Certificates**, then **+ > Apple Distribution**. In the Keychain Access app, find it under **My Certificates**, right-click, **Export**, and choose a password. The password is the second secret. For the first, run `base64 -i Certificates.p12 \| pbcopy` in Terminal and paste. |
| `DIST_PROFILE` | developer.apple.com > **Profiles > +**, choose **App Store Connect**, the app's id (with Game Center and Declared Age Range ticked, or the build can't be signed) and that certificate, then download it. Run `base64 -i NAME.mobileprovision \| pbcopy` and paste. |

Delete the downloaded files afterwards, or keep them somewhere safe. Never put them in this folder's history: the repository is public.

**Send a build:** open **Actions > TestFlight > Run workflow** on `main` and approve it. After Apple has processed the build, it shows up under **TestFlight** in App Store Connect.

The certificate and the profile run out after a year. Make new ones the same way.

## Automatic check

Every pull request that touches the game, the site or the app is built and started in a simulator. The pictures are under the run's **Artifacts**.
