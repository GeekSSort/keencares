# KeenCares desktop 1.0: the SortPi way

The owner's choice (21 Dec 2026): build the desktop app the way SortPi's is built. The till's screens are carried
inside the app and answered from an encrypted database on the computer, so the till works with or without the
internet; changes go to the server in order and are never sold twice.

## What stays as it is
- **The till's code is the admin's own code** (`backend/src/admin/routes/counter/**`), built a second time for the
  app by `desktop/till/vite.config.mjs`. Nothing is copied by hand: only `lib/sdk` (which talks to the server) and
  `@medusajs/admin-sdk` (the admin's route config) are swapped for the app's own. A change to the till reaches the
  website admin at once and the app at its next version (which installs itself).
- **The back office stays on the server** (the rest of the admin, opened in the app's window when online). SortPi
  can edit some back-office records offline; KeenCares staff do that work online, and Medusa's dashboard has
  hundreds of addresses an engine would have to know.

## How it fits together
```
till screens (bundled, kc://app/)  --kcDesktop.api()-->  main process: engine
                                                            |-- encrypted SQLite (catalogue, stock, customers, queue)
                                                            |-- online: forwards to the server with a device token
                                                            |-- offline: answers from the database, queues the change
                                                            '-- replays the queue in order, idempotent, with backoff
```

## Steps
1. **Foundation**
   - device keys on the server: a till computer is registered once by a staff login and then swaps its own key
     for a short-lived staff token; the owner can switch a computer off in Shop settings;
   - the till bundled and served from `kc://app/`, its server calls going through the main process;
   - encrypted SQLite (key kept by the computer's password store, `safeStorage`);
   - auto-update from GitHub Releases (never during a sale; lowest allowed version);
   - no white screens (boot guard, reload after a crash), window size remembered, menus.
2. **Offline till**
   - download of the catalogue, stock, expiry batches, customers (dues, points), shop rules;
   - barcode and name search on the computer;
   - the change queue (numbered, uuid7 keys), replay with backoff, server clock, offline receipt numbers;
   - status corner (Offline, N waiting, Needs attention) and the Sync issues list (Resend, Dismiss);
   - an encrypted copy of unsent work, restored if the database is ever unreadable;
   - the old `offline-sales.json` queue is moved in, and `till.html` retires.
3. **Offline parity:** split payment, credit (baki), held sales, same-computer returns, the day's closing rules.
4. **Hardware and safety**
   - printer setup steps with a test print, a guard before an A4 page goes to the roll, raw ESC/POS fallback;
   - PIN lock (idle 5 minutes, Ctrl+L), first-run steps, a self-test.

## Rules
- The server stays the judge of money: offline sales are re-checked when they arrive (`lib/offline.ts`).
- Every queued change carries its own key; sending it twice never books it twice.
- An app older than the server's lowest desktop version is asked to update before it sells online.
