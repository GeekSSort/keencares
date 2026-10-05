# KeenCares desktop

The admin as a desktop app, for Windows (the counter PC) and Mac (the owner). It is a window around the admin
that lives on the server (`/app`): every screen stays in the backend, so admin changes show up here without a
new release of this app. Built with Electron.

## What it adds over a browser tab
- **Receipts and barcode labels print straight to the chosen printer**, with no print window. The admin opens its
  print pages with `window.open`; `main.js` catches those (`/admin/kc/print`, `/admin/kc/print/barcodes`), loads
  the page unseen, measures it and prints it. If that fails the page is shown, so a receipt is never lost.
  Invoices and anything else print the usual way.
- **A serial barcode scanner connects by itself.** No "allow this device" prompt; the admin's own scanner code
  (`backend/src/admin/lib/scanner.ts`) then reconnects on every start. A scanner in keyboard mode needs nothing.
- **Two modes**, chosen on first launch and under Settings: *The counter* opens the till full screen and starts
  with the computer; *The owner's computer* opens the dashboard.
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
npm start            # opens the app; first launch asks for the admin address (locally: http://localhost:9000)
npm run dist:mac     # dist/KeenCares-<version>.dmg        (on a Mac)
npm run dist:win     # dist/KeenCares Setup <version>.exe  (on Windows; GitHub builds it: .github/workflows/desktop.yml)
```
**The blackout rehearsal.** `KC_E2E_EMAIL=… KC_E2E_PASSWORD=… npm run rehearse` (a test admin, e.g. the one in
`e2e/.env`; the backend must be running locally) plays a whole outage: sign in, save the catalogue, cut the
connection, open the offline till, ring up a sale, bring the connection back, and check the sale reached the
server once with the right total. Twelve steps, one line each; it leaves one test sale in the local database.

A developer check that needs no clicking: `KC_SMOKE=out.png npx electron . --user-data-dir=/tmp/kc` opens the
window, saves a picture, prints what it found (address, text, printers) and quits.

## Settings
One small file, `settings.json`, in the app's data folder (`%APPDATA%/KeenCares` on Windows,
`~/Library/Application Support/KeenCares` on a Mac): the server address, the mode, the two printers and the
scanner's port. Signing in is remembered by the window itself, like a browser.

## Safety
The admin page is remote content, so it gets nothing from the computer except the word "desktop"
(`window.kcDesktop.isDesktop`). Only the two pages shipped with the app (`setup.html`, `offline.html`) can read
or save settings, and `main.js` checks the caller. Links to other websites open in the normal browser.

## Not done yet
- **Signing.** The builds are unsigned: Windows shows a warning at install, and a Mac refuses to open the app
  until it is allowed in System Settings > Privacy & Security. A Windows certificate and an Apple Developer
  account fix that.
- **Auto-update.** A new version is installed by hand for now.
- **The cash drawer.** Most drawers plug into the receipt printer and open when it prints: switch that on in the
  printer's own settings in Windows ("open cash drawer before printing"). The app does not send the pulse itself.
- **Tested on real hardware.** The window, setup screen, printer list and a sale on the offline till were checked
  on a Mac; the server's side of sending offline sales is covered by `e2e/tests/admin/shop-books.spec.ts`. Not yet
  tried: silent printing, the drawer and the scanner on a receipt printer or on Windows, and the app sending its
  saved sales while signed in.
