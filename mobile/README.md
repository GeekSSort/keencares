# KeenAdmin (Android)

The staff app: a small native shell that opens the shop's admin (`<admin host>/app`) in a web view. It has no pages of its
own, so every change to the admin shows up in the app without a new release. Built with [Capacitor](https://capacitorjs.com) 8.
The customer app is `../app/` (Expo, "KeenCares"); the shop's own pages open from the admin's "Open the shop".

## What makes it feel like an app
- **Launch:** a green splash with the K on a white disc (Android 12+ splash API in `styles.xml`, `drawable-nodpi/splash_icon.png`;
  older phones show `drawable/splash.png`). `MainActivity` keeps it up until the admin has painted (4 s at most), and the web view
  is green too, so there is no white flash.
- **Icon:** lime background with the K, so it cannot be mistaken for the customer app. Long-press it for shortcuts to
  **Counter, Orders, Inventory and Today** (`res/xml/shortcuts.xml`; each carries a `kc_path` the activity opens).
- No stretch glow at the edges, the phone's font size does not resize the admin, Back goes up one page and leaves only from the first.
- The web view's user agent ends in `KeenCaresApp`; the admin uses it to show the camera **Scan** button and to print.
- A "No connection" screen (`www/index.html`) whose **Try again** goes back to the admin (`www/config.js` is written from
  `KC_ADMIN_URL` by `capacitor.config.js`, and is not committed).
- Haptics: the admin calls `navigator.vibrate`; the app only holds the `VIBRATE` permission.
- Payment gateway and other links: the list is `allowNavigation` in `capacitor.config.js`.

## Staff: the admin in the same app
One app, two logins. The shop's footer shows **Staff login** only inside this app (`storefront/.../app-shell/staff-link.tsx`,
address `NEXT_PUBLIC_ADMIN_URL`, default `https://api.keencares.com/app`); it opens the admin in the same window, and the
admin's More sheet has **Open the shop** to go back. The admin host must be in `allowNavigation`
(`KC_ADMIN_URL`, default `https://api.keencares.com`). What a login may do is decided by the server, as on the website.
- **Camera scanner:** `@capacitor-mlkit/barcode-scanning` (Google's code scanner; no camera permission prompt). The admin
  shows a **Scan** button on the till, Inventory, Purchases and Add product only inside this app
  (`backend/src/admin/lib/scanner.ts`, `components/scan-button.tsx`). A known barcode goes into the sale; an unknown one opens
  "It is a new product". The first scan on a phone may download Google's scanner module once.
- **Printing:** the web view cannot print by itself. `MainActivity.java` exposes `KcPrint.print()` and the admin's print pages call it, so **Print** on a receipt or label opens Android's print dialog and sends it to a wifi printer the phone can see. Needs a build with this file (`npm run apk`).
- Plain http (the shop's server before it has a domain) needs `cleartext`, which `capacitor.config.js` turns on whenever
  `KC_ADMIN_URL` starts with `http://`.

## Build
Needs Node 20+, JDK 21 and the Android SDK (`ANDROID_HOME`).

```bash
npm install
npm run apk          # debug APK that opens the admin on api.keencares.com (KC_ADMIN_URL=... for another server)
                     # -> android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

To try it against the admin on your own machine (emulator; `10.0.2.2` is the host computer):

```bash
KC_ADMIN_URL=http://10.0.2.2:9000 npm run apk
```

On a real phone connected with `adb`, `npm run apk:local` does it all: it forwards the phone's `localhost:8000` and
`:9000` to this computer (`adb reverse`), builds an APK that opens the admin at `http://localhost:9000/app`, and installs it. The
forwarding is lost when the phone disconnects; run `adb reverse tcp:8000 tcp:8000 && adb reverse tcp:9000 tcp:9000` again.

Run `npm run apk` again without `KC_ADMIN_URL` before sharing a build, or it will keep pointing at your machine.

## Builds for the testers (automatic)
`.github/workflows/android.yml`: a push to `main` that touches `mobile/` builds KeenAdmin, one that touches `app/` builds KeenCares
(both use the live shop). The app is signed, checked and sent by Firebase App Distribution to the group `testers`, who get an e-mail.
By hand: GitHub > Actions > **Android apps** > Run workflow, on `main`. Builds are numbered from 101 up; one made by hand is 1.
- **Testers** are added and removed in Firebase > App Distribution > Testers and Groups. Their addresses never go in this public repository.
- **Set up once:** `bash tools/android-ci-secrets.sh` on the computer with the signing keys (puts them in the GitHub environment
  `android-release`, which only `main` can use), and `tools/android-ci-google.sh` in Google Cloud Shell (lets `main` upload; no Google
  key is stored). Run the first again if a key, a password or the shop's publishable key changes.
- The APK is not attached to the GitHub run, because anybody could download it from a public repository.
- A phone that has a build made by hand updates to these normally: they are signed with the same key.

## Release for the Play Store
1. Make the signing keys once: `bash tools/android-keys.sh` in the repository root. It asks for a password per app and keeps the keys
   in `~/.keencares/android-signing`, outside the repository. **Back up that folder and the passwords: without the same key, nobody
   who has the app can update it.** Never commit a `.jks` file or its password.
2. `npm run apk:release` builds a signed APK to hand out (Firebase App Distribution):
   `android/app/build/outputs/apk/release/app-release.apk`. Without the key it is `app-release-unsigned.apk` and does not install.
3. Raise `versionName` in `android/app/build.gradle`, and give each upload a higher build number than the last:
   `KC_ANDROID_VERSION_CODE=<number>` in front of the build command.
4. `npm run release` builds `android/app/build/outputs/bundle/release/app-release.aab`.

Google Play reviews web view apps under its "minimum functionality" policy, so the listing should describe the shop,
not the wrapper.

## Changing things
- App name, id, address: `capacitor.config.js`, then `npm run sync`.
- Icons and splash: files under `android/app/src/main/res/mipmap-*` and `drawable*/splash.png`.
