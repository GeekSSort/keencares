// The app is a web view around the shop: it ships no pages of its own and opens APP_URL.
// For a build that opens a local dev site in the emulator: KC_APP_URL=http://10.0.2.2:8000 npm run apk
const APP_URL = process.env.KC_APP_URL || "https://keencares.com"
// where staff sign in to the admin (the same server as the shop's API); opens inside the app from "Staff login" in the shop's footer
const ADMIN_URL = process.env.KC_ADMIN_URL || "https://api.keencares.com"
const adminHost = new URL(ADMIN_URL).hostname
const local = APP_URL.startsWith("http://") || ADMIN_URL.startsWith("http://")

/** @type {import('@capacitor/cli').CapacitorConfig} */
module.exports = {
  appId: "com.keencares.app",
  appName: "KeenCares",
  // only shown if the shop cannot be reached at all on first launch
  webDir: "www",
  // the site hides its "install the app" offer when it sees this
  appendUserAgent: "KeenCaresApp",
  backgroundColor: "#FFFFFF",
  server: {
    url: APP_URL,
    cleartext: local,
    // pages that must open inside the app: the shop itself and the payment gateways it sends the buyer to and back
    // from. Anything else (WhatsApp, Facebook, a courier's tracking page) opens in the phone's browser or its app.
    allowNavigation: ["keencares.com", "*.keencares.com", adminHost, "*.sslcommerz.com", "*.bka.sh", "*.bkash.com"],
    errorPath: "index.html",
  },
  android: { allowMixedContent: local },
}
