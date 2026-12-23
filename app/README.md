# KeenCares shopping app (React Native)

A native shopping app for KeenCares, built with Expo (SDK 57) and Expo Router. It talks to the same Medusa store API as
the website, so products, prices, the bag and orders are shared. (`mobile/` is the older Android app that only wraps the
website in a web view.)

## What it does
- **Shelf (home):** what the customer bought stands on shelves and counts down the days left; the one running out soonest has a one-tap Refill. It needs a signed-in customer with orders; otherwise it shows an empty shelf that points to the shop. The countdown is `metadata.kc_refill_days` on the product ("Lasts about (days)" in the admin) times the quantity, from the order date (`src/lib/shelf.ts`).
- **Shop and Search:** categories as pills, products standing on shelves of three. Search shows recent searches and popular products, never a blank page.
- **Product:** photos, price, saving, how long it lasts, stock, variants, add to bag. Prescription-only items cannot be ordered.
- **Bag and checkout:** cash on delivery, with the delivery fee set by district (Inside Dhaka / Outside Dhaka).
- **You:** sign in or create an account with an email and password (as on the website), see your orders, track a parcel, and reach the help pages.

Not built yet: bKash and SSLCommerz payments, reviews, bundles (a bundle already in the bag can be removed), blog,
promo codes and banners, dark mode, Bangla, the new app icon and splash screen.

## Run it
Needs Node 22.22.0+, JDK 21 and the Android SDK (`ANDROID_HOME`). The backend must be running (`bash dev.sh` in the repo root).

```bash
cp .env.example .env.local      # then put in the publishable key
npm install
adb reverse tcp:8081 tcp:8081 && adb reverse tcp:9000 tcp:9000   # phone's localhost -> this computer
npx expo run:android            # builds, installs and starts the dev server
```

For an iPhone: `npx expo run:ios --device` (needs Xcode and your Apple developer signing). A phone cannot use
`localhost`, so set `EXPO_PUBLIC_MEDUSA_URL` to this computer's Wi-Fi address, e.g. `http://192.168.0.142:9000`.
`plugins/with-ios-scenes.js` switches on the scene life cycle that iOS 27 requires; without it the app stops at launch.

After the first build, `npx expo start` is enough unless a native dependency changes. Mobile-number sign-in (SMS code, phone + password) is switched off, as on the website; set
`EXPO_PUBLIC_PHONE_LOGIN=1` to bring it back (the SMS code is then printed in the backend log, `[otp:dev] <phone> -> <code>`).

## Build an APK to hand out
GitHub does this by itself when a change to `app/` reaches `main`, and Firebase sends it to the testers (see "Builds for the testers"
in `mobile/README.md`). By hand:

`npm run apk:release` builds a signed APK that uses the **live shop**: `android/app/build/outputs/apk/release/app-release.apk`.
Orders placed in it are real orders. It needs, once:
1. The signing keys: `bash tools/android-keys.sh` in the repository root (see `mobile/README.md`).
2. The live shop's publishable key in `app/.env.production.local` (not committed): `EXPO_PUBLIC_MEDUSA_KEY=pk_...`

## Where things are
- `src/app/` screens (Expo Router): `(tabs)/` holds Home, Categories, Search, Bag, Account; plus `product/[handle]`,
  `category/[handle]`, `checkout`, `order/[id]`.
- `src/lib/api.ts` store API client, money and phone helpers. `src/lib/store.tsx` the bag and sign-in state.
- `src/lib/theme.ts` design tokens for "your medicine shelf": the green field (Shelf, Shop, Search), the pale page
  (product details, bag, checkout, You), and amber, which is only for the actions that buy. The design itself
  (direction, screens, critique) is in the "KeenCares App Design" folder on the owner's Desktop.
- `src/components/ui.tsx` the shared pieces: `Niche` (the white arch a product stands in), `Plank` (the shelf),
  `ShelfGrid`, `Stepper`, `Btn` (`kind="buy"` is the amber one), `T` (text).
- The typeface is Baloo Da 2 (`@expo-google-fonts/baloo-da-2`): rounded, with Latin, digits, the taka sign and Bangla.
  Its line box is taller than its ink, so `T` sets line heights itself.
- `src/lib/districts.ts` is a copy of the website's district list (`storefront/src/lib/util/bd-districts.ts`); change both together.

Check before committing: `npx tsc --noEmit && npx expo lint`.

## Native E2E tests (Maestro, Android and iOS)

The same three flows in `../e2e/mobile/flows/` run against the installed native app (`com.keencares.shop`):
shop/search/bag navigation, password login surviving an app restart, and guest COD checkout with order-detail access.
They use accessibility labels and stable test IDs, with automatic waits rather than fixed sleeps.

1. Install Java 17+, Android SDK for Android and Xcode for iOS. Run `bash e2e/mobile/setup-maestro.sh` from the
   repository root to install [Maestro CLI](https://docs.maestro.dev/maestro-cli) 2.11.0 locally. The installer verifies
   the official release checksum and leaves global tools unchanged; the runner prefers this local version.
2. Set the local API URL and publishable key in `.env.local`. Expo gives `.env.development.local` precedence if it exists.
   The Android runner forwards ports 8081 and 9000 with `adb reverse`; iOS Simulator can reach the Mac at `localhost`.
3. Copy `../e2e/mobile/.env.example` to `../e2e/mobile/.env.local` and fill in a dedicated local customer's email/password.
   The runner verifies that login and reads the customer's name before testing. Credentials and reports stay ignored
   outside the app's Metro bundle tree. Never put test credentials inside app source files or route folders.
4. Boot an Android emulator and/or iOS simulator. Build/install once with `npm run android` or `npm run ios`.
   Keep `npx expo start --port 8081` running for debug builds. The iOS flows reconnect the development client after
   clearing app data; set `METRO_URL` if Metro is elsewhere (default `http://localhost:8081`). Rebuild after native dependency changes.
5. Run from `app/`:

   ```bash
   npm run test:e2e:android
   npm run test:e2e:ios
   ```

With multiple devices, set `MAESTRO_DEVICE` to the Android serial or iOS UDID. The runner refuses to guess between devices.
Flows clear app data, so use a dedicated test emulator/simulator. Android API 35 is the local baseline; the installed
API 37.1 image caused Maestro's text-input device server to time out. iOS 27 on iPhone 18 Pro is also verified locally.
The iOS runtime must finish booting and its XCTest driver must be ready before Maestro can run. The Android runner
waits up to two minutes for boot completion. On this 16 GB Mac, stop one simulator before testing the other;
running both encountered Android ADB disconnects and a QEMU crash.

Checkout is skipped by default because placing an order sends SMS. To enable it, start the local backend with mock
SMS/couriers using `bash e2e/run.sh up` from the repo root, then run `E2E_MOCKS=1 npm run test:e2e:android` (or `:ios`).
That flag must describe the running backend; it does not reconfigure one that is already running. The checkout test
chooses an in-stock product and creates a clearly marked test order; it never calls a payment gateway.
For a focused rerun, append a flow filename, e.g. `E2E_MOCKS=1 npm run test:e2e:android -- 03-checkout.yaml`.

Reports, screenshots and traces are written under `e2e/mobile/reports/<platform>/<timestamp>/report.html` at the repository root.
These are simulator/emulator checks; physical-device behavior, real payments, SMS delivery and hardware are separate gates.
