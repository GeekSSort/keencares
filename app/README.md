# KeenCares shopping app (React Native)

A native shopping app for KeenCares, built with Expo (SDK 57) and Expo Router. It talks to the same Medusa store API as
the website, so products, prices, the bag and orders are shared. (`mobile/` is the older Android app that only wraps the
website in a web view.)

## What it does
- **Home, Categories, Search:** browse and find products. Search shows recent searches and popular products, never a blank page.
- **Product:** photos, price, stock, variants, add to bag. Prescription-only items cannot be ordered.
- **Bag and checkout:** cash on delivery, with the delivery fee set by district (Inside Dhaka / Outside Dhaka).
- **Account:** sign in with an SMS code, see your orders, track a parcel, and reach the help pages.

Not built yet: bKash and SSLCommerz payments, reviews, bundles (a bundle already in the bag can be removed), blog,
promo codes, dark mode, Bangla.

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
- `src/lib/theme.ts` design tokens, taken from the website so both look like one product: ink borders, hard offset
  shadows, the shop's green and lime, four type sizes on an 8-point spacing scale. `Block` in `src/components/ui.tsx`
  is the website's bordered card with its offset shadow.
- `assets/fonts/` the website's typefaces. `KCShout.ttf` is Anek Bangla fixed at weight 800 and 80% width (what the
  site's `.kc-shout` sets), made from the Google Fonts variable file because React Native cannot set font width.
- `src/lib/districts.ts` is a copy of the website's district list (`storefront/src/lib/util/bd-districts.ts`); change both together.

Check before committing: `npx tsc --noEmit && npx expo lint`.
