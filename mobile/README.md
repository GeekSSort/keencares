# KeenCares Android app

A small native app that opens the shop (`https://keencares.com`) in a web view. It has no pages of its own, so every
change to the storefront shows up in the app without a new release. Built with [Capacitor](https://capacitorjs.com) 8.

## What the app adds over the website
- An icon on the home screen and a splash screen (made from `storefront/public/icon-*.png`).
- The phone's Back button goes back one page and leaves the app only from the first page (`MainActivity.java`).
- Payment gateways (SSLCommerz, bKash) open inside the app so the buyer comes back to the order. Other links
  (WhatsApp, Facebook, courier tracking, phone calls) open in their own apps. The list is `allowNavigation` in
  `capacitor.config.js`.
- A "No connection" screen (`www/index.html`) when the shop cannot be reached.
- The web view's user agent ends in `KeenCaresApp`; the site uses it to hide its "install the app" card.
- Haptics: a light tick on every tap and a stronger one when something goes in the bag. The site does this with
  `navigator.vibrate` (`app-shell/pwa.tsx`, `fly-to-cart.ts`); the app only has to hold the `VIBRATE` permission.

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
  `KC_APP_URL` or `KC_ADMIN_URL` starts with `http://`.

## Build
Needs Node 20+, JDK 21 and the Android SDK (`ANDROID_HOME`).

```bash
npm install
npm run apk          # debug APK that opens https://keencares.com
                     # -> android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

To try it against the storefront on your own machine (emulator; `10.0.2.2` is the host computer):

```bash
KC_APP_URL=http://10.0.2.2:8000 npm run apk
```

On a real phone connected with `adb`, `npm run apk:local` does it all: it forwards the phone's `localhost:8000` and
`:9000` to this computer (`adb reverse`), builds an APK that opens `http://localhost:8000`, and installs it. The
forwarding is lost when the phone disconnects; run `adb reverse tcp:8000 tcp:8000 && adb reverse tcp:9000 tcp:9000` again.

Run `npm run apk` again without `KC_APP_URL` before sharing a build, or it will keep pointing at your machine.

## Release for the Play Store
1. Create a signing key once and keep it safe (losing it means you can never update the app):
   `keytool -genkey -v -keystore keencares.jks -keyalg RSA -keysize 2048 -validity 10000 -alias keencares`
2. Add the key to `android/app/build.gradle` (`signingConfigs`) or sign in Android Studio
   (Build > Generate Signed App Bundle). Never commit the `.jks` file or its passwords.
3. Raise `versionCode` and `versionName` in `android/app/build.gradle` for every upload.
4. `npm run release` builds `android/app/build/outputs/bundle/release/app-release.aab`.

Google Play reviews web view apps under its "minimum functionality" policy, so the listing should describe the shop,
not the wrapper.

## Changing things
- App name, id, address: `capacitor.config.js`, then `npm run sync`.
- Icons and splash: files under `android/app/src/main/res/mipmap-*` and `drawable*/splash.png`.
