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
