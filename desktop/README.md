# KeenCares desktop

The till and the admin as a desktop app, for Windows (the counter PC) and Mac (the owner). Built with Electron.
The plan it follows (SortPi's desktop design, in four steps) is `PLAN.md`.

- **The till is inside the app** (`kc://app/`): the admin's own till page (`backend/src/admin/routes/counter`),
  built a second time by `till/vite.config.mjs` into `dist-till/` with the providers Medusa's admin would give it.
  The app answers `/admin/*`, `/auth/*` and `/static/*` from that page by forwarding them to the shop's server with
  this computer's token (`lib/protocol.js`), so the till's code is unchanged. A link out of the till (an order
  number) opens the back office on that page.
- **The back office** is the admin on the server (`/app`), signed in by the same token (`POST /auth/session`).
  `Ctrl 1` is the till, `Ctrl 2` the back office.

## What it adds over a browser tab
- **Receipts and barcode labels print straight to the chosen printer**, with no print window. The admin opens its
  print pages with `window.open`; `main.js` catches those (`/admin/kc/print`, `/admin/kc/print/barcodes`), loads
  the page unseen, measures it and prints it. If that fails the page is shown, so a receipt is never lost.
  Invoices and anything else print the usual way.
- **A serial barcode scanner connects by itself.** No "allow this device" prompt; the admin's own scanner code
  (`backend/src/admin/lib/scanner.ts`) then reconnects on every start. A scanner in keyboard mode needs nothing.
- **Two modes**, chosen on first launch and under Settings: *The counter* opens the till full screen and starts
  with the computer; *The office* opens the dashboard.
- **First-run steps** (`setup.html`, English and Bangla): welcome, the shop's address (checked while typed), a staff
  sign-in, what the computer is for, the receipt printer (its state, a real test receipt with a ruler, the cash
  drawer's "Open it"), then a summary with the keys to know. Opened again under Settings it starts on that summary,
  each part with its own Change.
- **This computer has its own key, not a password.** The sign-in registers the computer (`POST /admin/kc/devices`);
  the app keeps only the device's id and secret and swaps them for a two-hour staff token (`POST /kc/device/token`,
  `backend/src/lib/devices.ts`). The owner sees every till computer under Shop settings > Till computers and can
  switch one off: its token is refused at once.
- **Updates itself** (`lib/updates.js`, electron-updater reading `https://downloads.keencares.com/desktop`): it downloads in the background,
  the till's top strip says "Update ready", and it is installed on restart, never in the middle of a sale. The
  server can refuse an app older than `KC_DESKTOP_MIN_VERSION`.
- A plain "Cannot reach the shop" screen that comes back by itself when the connection returns.

## The offline till
The admin itself needs the internet, so the counter has a second, small till built into this app for when it is down.
- **While online** the app keeps a copy of the catalogue on the PC (`catalog.json`: products, prices, the tax rule),
  refreshed every five minutes with the admin's own sign-in.
- **When the shop cannot be reached** the counter gets `till.html`: scan or search, discount, cash / bKash / card,
  change, a receipt numbered `OFF-yymmdd-hhmm-n`. Each sale is written to `offline-sales.json` before anything else.
- **When the connection is back** the sales are sent to `POST /admin/kc/counter/offline` and become ordinary counter
  orders. The server never records the same sale twice, books it at what was charged, and lifts the shelf count
  when the website sold the same piece meanwhile (it says so in the admin History). A return finds an offline
  sale by its `OFF-` number.
- The sums are in `till-math.js`, the same rules as the server, checked by `npm run check`.

Not available offline: returns, credit and dues, split payment, promo codes, adding a product, closing the day,
a serial-mode scanner (a scanner that types like a keyboard works), and Bangla. bKash transaction IDs are
recorded as typed and cannot be checked for reuse until the sale is sent.

If the PC is lost or its disk fails before the sales are sent, those sales are missing from the books; the paper
receipts are the only record. Sending needs someone signed in to the admin in this app.

## Run and build
```bash
npm install
npm start            # builds the till, opens the app; the first run asks for the address (locally: localhost:9000)
npm run dist:mac     # dist/KeenCares-Mac.dmg      (on a Mac)
npm run dist:win     # dist/KeenCares-Setup.exe    (on Windows; GitHub builds it: .github/workflows/desktop.yml)
```
**The blackout rehearsal.** `KC_E2E_EMAIL=… KC_E2E_PASSWORD=… npm run rehearse` (a test admin, e.g. the one in
`e2e/.env`; the backend must be running locally) plays a whole outage: sign in, save the catalogue, cut the
connection, open the offline till, ring up a sale, bring the connection back, and check the sale reached the
server once with the right total. Twelve steps, one line each; it leaves one test sale in the local database.

A developer check that needs no clicking: `KC_SMOKE=out.png npx electron . --user-data-dir=/tmp/kc` opens the
window, saves a picture, prints what it found (address, text, printers) and quits. `KC_WINDOWED=1` keeps the
counter mode out of full screen, and `KC_NO_HARDWARE=1` makes the setup's test receipt and drawer pretend (for a
scripted run). `npm run check` runs the till sums, the printer helpers and `test/` (the store, the address rules,
the token renewal).

## Publishing a version
The installers and the update feeds live in the Cloudflare R2 bucket `keencares-downloads`, at
`https://downloads.keencares.com/desktop`. Staff download from Shop settings > Till computers; installed apps update
from there.
1. Raise `version` in `package.json` and merge it.
2. `git tag desktop-v<version> && git push origin desktop-v<version>`: GitHub builds Windows and Mac and keeps the
   files on the run for 30 days.
3. `bash desktop/publish.sh desktop-v<version>` on a computer signed in to Cloudflare (`npx wrangler login`): it
   takes that build and uploads it (the installers, then the update feeds last). On a slow line run it again if it
   stops: the download resumes from `~/Library/Caches/keencares-desktop`. Each version is also kept under
   `desktop/<version>/`, and **only the two newest stay**: after the upload the files of older versions are deleted
   to save space (`KC_KEEP_VERSIONS` changes the number). `desktop/versions.txt` in the bucket lists them.
   No key is kept in GitHub. If the repository ever gets the secrets `R2_DOWNLOADS_KEY_ID` and
   `R2_DOWNLOADS_SECRET` (an R2 token for this bucket only; `R2_ACCOUNT_ID` is set), the workflow uploads by itself.

To go back a version, publish that version's tag again (its build is kept 30 days; older ones: run the workflow on
the tag again). The domain `downloads.keencares.com` was connected to the bucket on 21 Dec 2026 (minimum TLS 1.2).

## Settings
An encrypted database, `till.db`, in the app's data folder (`%APPDATA%/KeenCares` on Windows,
`~/Library/Application Support/KeenCares` on a Mac; SQLCipher through `better-sqlite3-multiple-ciphers`, its key in
`till.key`, sealed by the system's keychain through Electron's `safeStorage`; `lib/store.js`). It holds the server
address, this computer's key, the mode, the printers, the drawer, the language and the window's place. The app
refuses to start where the system cannot seal the key. An old `settings.json` is moved in on the first start.

## Safety
The back office is remote content, so it gets only the drawer and the printer's state (`window.kcDesktop`). The
till in `kc://app/` also gets the app's state, the update and Settings. Only the pages shipped as files
(`setup.html`, `offline.html`) can read or save settings, sign in or test the printer; `main.js` checks the caller.
Links to other websites open in the normal browser.

## Not done yet
- **Signing.** The builds are unsigned: Windows shows a warning at install, and a Mac refuses to open the app
  until it is allowed in System Settings > Privacy & Security. A Windows certificate and an Apple Developer
  account fix that.
- **Auto-update on a Mac** needs the app signed (Apple refuses an unsigned update); Windows updates unsigned.
  A release is a `desktop-v<version>` tag (the workflow checks it matches `package.json`).
- **The till offline in the new way** (its own copy of the catalogue in `till.db`, changes sent in order, Sync
  issues): step 2 of `PLAN.md`. Until then the old offline till below is what the counter falls back to.
- **Tested on real hardware.** The window, setup screen, printer list and a sale on the offline till were checked
  on a Mac; the server's side of sending offline sales is covered by `e2e/tests/admin/shop-books.spec.ts`. Not yet
  tried: silent printing, the drawer and the scanner on a receipt printer or on Windows, and the app sending its
  saved sales while signed in.
