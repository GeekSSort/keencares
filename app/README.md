# KeenCares shopping app (React Native)

A native shopping app for KeenCares, built with Expo (SDK 57) and Expo Router. It talks to the same Medusa store API as
the website, so products, prices, the bag and orders are shared. (`mobile/` is the older Android app that only wraps the
website in a web view.)

## What it does
- **Shelf (home):** what the customer bought stands on shelves and counts down the days left; the one running out soonest has a one-tap Refill. It needs a signed-in customer with orders; otherwise it shows an empty shelf that points to the shop. The countdown is `metadata.kc_refill_days` on the product ("Lasts about (days)" in the admin) times the quantity, from the order date (`src/lib/shelf.ts`).
- **Shop and Search:** categories as pills, products standing on shelves of three. Search shows recent searches and popular products, never a blank page.
- **Product:** photos, price, saving, how long it lasts, stock, variants, add to bag. Prescription-only items cannot be ordered.
- **Bag and checkout:** cash on delivery, with the delivery fee set by district (Inside Dhaka / Outside Dhaka).
- **You:** sign in with an SMS code, see your orders, track a parcel, and reach the help pages.

Not built yet: bKash and SSLCommerz payments, reviews, bundles (a bundle already in the bag can be removed), blog,
promo codes and banners, dark mode, Bangla, the new app icon and splash screen.

## Run it
Needs Node 20+, JDK 21 and the Android SDK (`ANDROID_HOME`). The backend must be running (`bash dev.sh` in the repo root).

```bash
cp .env.example .env.local      # then put in the publishable key
npm install
adb reverse tcp:8081 tcp:8081 && adb reverse tcp:9000 tcp:9000   # phone's localhost -> this computer
npx expo run:android            # builds, installs and starts the dev server
```

For an iPhone: `npx expo run:ios --device` (needs Xcode and your Apple developer signing). A phone cannot use
`localhost`, so set `EXPO_PUBLIC_MEDUSA_URL` to this computer's Wi-Fi address, e.g. `http://192.168.0.142:9000`.
`plugins/with-ios-scenes.js` switches on the scene life cycle that iOS 27 requires; without it the app stops at launch.

After the first build, `npx expo start` is enough unless a native dependency changes. In development the SMS code for
sign-in is printed in the backend log (`[otp:dev] <phone> -> <code>`).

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
