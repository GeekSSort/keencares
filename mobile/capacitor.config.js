// KeenAdmin is the staff app: a web view around the shop's admin. It ships no pages of its own and always opens the admin.
// Against another server: KC_ADMIN_URL=https://api-staging.keencares.com npm run apk
const ADMIN_URL = process.env.KC_ADMIN_URL || "https://api.keencares.com"
const adminHost = new URL(ADMIN_URL).hostname
// the "No connection" page (www/index.html) is local and has to know where "Try again" goes: write it next to the page
require("fs").writeFileSync(require("path").join(__dirname, "www", "config.js"), `window.KC_URL = ${JSON.stringify(`${ADMIN_URL}/app`)}\n`)
const local = ADMIN_URL.startsWith("http://")

/** @type {import('@capacitor/cli').CapacitorConfig} */
module.exports = {
  appId: "com.keencares.app",
  appName: "KeenAdmin",
  // only shown if the admin cannot be reached at all on first launch
  webDir: "www",
  // the site hides its "install the app" offer when it sees this
  appendUserAgent: "KeenCaresApp",
  backgroundColor: "#00873F", // the splash colour, so the web view is never white while the admin loads
  server: {
    url: `${ADMIN_URL}/app`,
    cleartext: local,
    // pages that must open inside the app: the admin, the shop (the admin's "Open the shop") and the payment gateways
    // the shop sends a buyer to. Anything else (WhatsApp, Facebook, a courier's tracking page) opens in the phone's browser or its app.
    allowNavigation: ["keencares.com", "*.keencares.com", adminHost, "*.sslcommerz.com", "*.bka.sh", "*.bkash.com"],
    errorPath: "index.html",
  },
  android: { allowMixedContent: local },
}
