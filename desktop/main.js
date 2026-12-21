// KeenCares desktop 1.0, built the way SortPi's desktop is (see PLAN.md):
//   - the till's screens ship inside the app (kc://app/, built from the admin's own till code by till/), and its
//     calls to the shop go through lib/protocol.js: to the server as this computer's login now, and from the
//     encrypted database when offline (step 2)
//   - this computer is registered once by a staff login and keeps its own key (lib/server.js), encrypted in the
//     till's database (lib/store.js: SQLCipher, key kept by the computer's password store)
//   - new versions install themselves, never during a sale (lib/updates.js)
//   - the back office (the rest of the admin) stays on the server and opens in this window, signed in
//   - receipts and labels print straight to their printer, the cash drawer opens, a serial scanner connects alone
//   - when staff have PINs the app starts locked (lock.html): a person taps their name and types their PIN, and it
//     locks again on Lock (Cmd/Ctrl+L), after a few idle minutes, and when the computer sleeps
const { app, BrowserWindow, Menu, dialog, ipcMain, net, powerMonitor, protocol, safeStorage, screen, session, shell } = require("electron")
const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")
const APP_ICON = path.join(__dirname, "assets", process.platform === "win32" ? "icon-win.png" : "icon.png")
const { totals, taka } = require("./till-math")
const { pickBatch, readQueue } = require("./till-queue")
const { DRAWER_PULSE, receiptPrinterHealth, sendRaw } = require("./printer")
const { openStore, StoreProblem } = require("./lib/store")
const { createServer, origin, connectProblem } = require("./lib/server")
const { SCHEME, PRIVILEGES, handler, forwarder } = require("./lib/protocol")
const { createUpdates } = require("./lib/updates")
const { placeOnScreen, remember } = require("./lib/window-state")

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: PRIVILEGES }])
const TILL_URL = `${SCHEME}://app/`
const TILL_ROOT = path.join(__dirname, "dist-till")

/* ---------- settings: in the encrypted store; the old settings.json is read once and moved in ---------- */
// mode "counter" = the till PC (opens the till, full screen, with the computer); "owner" = the back office.
// drawerAddress: where the cash drawer's pulse goes when it is not the receipt printer by name ("192.168.1.50:9100")
// lockAfter: minutes of no mouse or keys before the app locks (only when staff have PINs); 0 = never
const DEFAULTS = { mode: "counter", receiptPrinter: "", labelPrinter: "", scannerPort: "", drawerAddress: "", lockAfter: 5 }
const LOCK_CHOICES = [0, 2, 5, 10, 30]
const MAC = process.platform === "darwin"
let store = null
let server = null
let updates = null
const settings = () => ({ ...DEFAULTS, ...(store?.get("prefs", {}) || {}), server: server?.server() || "" })
const savePrefs = (next) => store.set("prefs", { ...store.get("prefs", {}), ...next })

function moveOldSettings() {
  const file = path.join(app.getPath("userData"), "settings.json")
  if (!fs.existsSync(file) || store.get("prefs")) return
  try {
    const old = JSON.parse(fs.readFileSync(file, "utf8"))
    const at = origin(old.server)
    if (at) store.set("server", at)
    savePrefs({ mode: old.mode === "owner" ? "owner" : "counter", receiptPrinter: old.receiptPrinter || "", labelPrinter: old.labelPrinter || "", scannerPort: old.scannerPort || "", drawerAddress: old.drawerAddress || "" })
    fs.renameSync(file, file + ".moved")
  } catch {}
}

const backOffice = (page) => `${settings().server}${typeof page === "string" && /^\/app\/[\w\-/]*(\?s=[a-z]+)?$/.test(page) ? page : "/app/dashboard"}`
const isTill = (url) => String(url).startsWith(TILL_URL)
/** The shop's own pages: the till inside the app, and the admin on the server. */
const ours = (url) => { if (isTill(url)) return true; try { return new URL(url).origin === settings().server } catch { return false } }

let win = null
let setupWin = null

/* ---------- what the till and the back office are told: update, refusal, online ---------- */
let online = true
const state = () => ({ online, update: updates?.state() || null, refusal: server?.refusal() || null, user: server?.user() || null, version: app.getVersion(), mode: settings().mode,
  mac: MAC, pinsOn: !!server?.pinsOn(), computer: server?.device()?.name || "", server: settings().server.replace(/^https?:\/\//, "") })
const tellWindows = () => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && isTill(w.webContents.getURL())) w.webContents.send("desktop:state", state()) }

/* ---------- printing ---------- */
// The till opens its print pages (receipt, labels, invoice) with window.open. Here those are caught: a receipt goes
// straight to the printer with no print window: the one chosen in Settings, else this computer's default printer
// (the owner's wish, 21 Dec 2026: a print window at every sale is one click too many). "Ask every time" is a choice
// of its own (ASK). A label goes silently only to a label printer chosen in Settings (the default printer is often an
// A4 one); everything else prints the usual way.
const PRINT = /\/admin\/kc\/print(\/barcodes)?$/
const ASK = "ask"
const isReceipt = (url) => new URL(url).searchParams.get("doc") === "receipt" && !new URL(url).pathname.endsWith("/barcodes")
/** The printer a receipt goes to without asking: the chosen one, else the computer's default; "" = ask (or none). */
async function receiptDevice(wc) {
  const chosen = settings().receiptPrinter
  if (chosen === ASK) return ""
  if (chosen) return chosen
  const printers = await (wc || win?.webContents)?.getPrintersAsync().catch(() => []) || []
  return printers.find((p) => p.isDefault)?.name || ""
}
/** A printer named in Settings (never "ask" and never the default): what the cash drawer's raw pulse may go to. */
const namedReceiptPrinter = () => (settings().receiptPrinter === ASK ? "" : settings().receiptPrinter)
/** A print page of the admin on the server goes through the till's own address, which signs it in as this computer. */
const viaTill = (url) => { const u = new URL(url); return isTill(url) ? url : `${TILL_URL.slice(0, -1)}${u.pathname}${u.search}` }
async function printSilently(url, deviceName) {
  const u = new URL(viaTill(url))
  u.searchParams.delete("auto") // the page would open the print dialog by itself
  // a second receipt is the printer's own copy, so the page is drawn once and measured once
  const copies = u.searchParams.get("copies") === "2" ? 2 : 1
  u.searchParams.delete("copies")
  const page = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
  try {
    await page.loadURL(u.toString())
    // a receipt is as long as its content: measure the paper. Its width is the roll's (data-paper="58" or "80")
    const size = await page.webContents.executeJavaScript(`(() => { const p = document.querySelector(".page"); const r = (p || document.body).getBoundingClientRect(); return { w: r.width, h: r.height, paper: Number(document.body.dataset.paper) || 0 } })()`)
    const microns = (px) => Math.max(1000, Math.round(px * 264.583))
    await new Promise((resolve, reject) =>
      page.webContents.print(
        { silent: true, deviceName, copies, printBackground: true, margins: { marginType: "none" }, pageSize: { width: size.paper ? size.paper * 1000 : microns(size.w), height: microns(size.h) } },
        (ok, reason) => (ok ? resolve() : reject(new Error(reason || "The printer did not accept the page")))
      )
    )
  } finally { page.destroy() }
}
function openHandler({ url }) {
  // the till's customer screen is a blank window the till draws into itself
  if (url === "about:blank" || url === "") return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: "#0E281A", webPreferences: { sandbox: true } } }
  if (!ours(url)) { if (/^https?:|^mailto:|^tel:/.test(url)) shell.openExternal(url); return { action: "deny" } }
  const printPage = PRINT.test(new URL(url).pathname)
  const silent = printPage && (isReceipt(url) ? settings().receiptPrinter !== ASK : !!settings().labelPrinter && new URL(url).pathname.endsWith("/barcodes"))
  if (!silent) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { sandbox: true } } }
  ;(async () => {
    if (noHardware()) return console.log("[desktop] would print", url) // the self-checks never print
    const device = isReceipt(url) ? await receiptDevice() : settings().labelPrinter
    if (!device) throw Object.assign(new Error("No printer is set up on this computer"), { none: true })
    await printSilently(url, device)
  })().catch((e) => {
    // never lose a receipt: if silent printing fails, show the page so it can be printed by hand (with the print
    // window, to pick another printer); with no printer at all, just show it (a print window would lead nowhere)
    const page = new URL(viaTill(url))
    if (e.none) page.searchParams.delete("auto")
    const fallback = new BrowserWindow({ autoHideMenuBar: true, title: e.none ? "No printer: KeenCares receipt" : "KeenCares receipt", webPreferences: { sandbox: true } })
    fallback.loadURL(page.toString())
    win?.webContents.executeJavaScript(`console.warn(${JSON.stringify("[desktop] silent print failed: " + e.message)})`).catch(() => {})
  })
  return { action: "deny" }
}

/* ---------- the customer screen across the two tills ---------- */
// The full till and the offline till each draw their own customer screen: a second window named kc-customer-screen.
// Switching from one till to the other closes it and the next till opens its own in the same place (on the monitor
// that faces the customer, full screen), so the customer screen keeps working when the internet goes down or comes back.
const CUSTOMER = "kc-customer-screen"
let customerWin = null
let customerPlace = null   // where the last one stood: { bounds, fullscreen }
let customerWanted = false // the till that opens next opens its customer screen by itself
function trackCustomer(child, details) {
  if (details.frameName !== CUSTOMER) return
  customerWin = child
  if (customerPlace) { child.setBounds(customerPlace.bounds); if (customerPlace.fullscreen) child.setFullScreen(true) }
  const keep = () => { if (!child.isDestroyed()) customerPlace = { bounds: child.getNormalBounds(), fullscreen: child.isFullScreen() } }
  for (const ev of ["move", "resize", "enter-full-screen", "leave-full-screen"]) child.on(ev, keep)
  child.on("closed", () => { if (customerWin === child) customerWin = null })
}
function handOverCustomer() { if (customerWin && !customerWin.isDestroyed()) { customerWanted = true; customerWin.close() } }
const takeCustomer = () => { const w = customerWanted; customerWanted = false; return w }
/** To the offline till, the customer screen going with it. */
const offlineTill = () => { handOverCustomer(); return win?.loadFile("till.html") }

/* ---------- the old offline till (till.html), until step 2 moves it into the till itself ---------- */
// While online a copy of the catalogue is kept here; when the shop cannot be reached the counter sells from it on
// till.html, each sale saved in a file first and sent when the connection is back (backend/src/lib/offline.ts).
const CATALOG = () => path.join(app.getPath("userData"), "catalog.json")
const QUEUE = () => path.join(app.getPath("userData"), "offline-sales.json")
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, "utf8")) } catch { return fallback } }
const writeJson = (file, value) => { const tmp = file + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(value)); fs.renameSync(tmp, file) }
const readText = (file) => { try { return fs.readFileSync(file, "utf8") } catch { return null } }
let queueProblem = ""
const queue = () => {
  const main = readText(QUEUE())
  const { queue: q, problem } = readQueue(main, readText(QUEUE() + ".bak"))
  if (problem && main != null && !problem.startsWith("The saved sales file was damaged; the last good")) { try { fs.copyFileSync(QUEUE(), QUEUE() + ".damaged") } catch {} }
  queueProblem = problem
  return q
}
const saveQueue = (q) => { try { fs.copyFileSync(QUEUE(), QUEUE() + ".bak") } catch {} writeJson(QUEUE(), q) }
let misses = 0
let syncProblem = ""
let lastCatalog = 0
let asked = false // "switch to the offline till?" is asked once per outage
let lastPeople = 0

const api = (pathname, init = {}) => server.authed(pathname, { ...init, headers: { "content-type": "application/json" } })
const tillStatus = () => ({ online, pending: queue().pending.length, problem: syncProblem || queueProblem })
const onOldTill = () => !!win && win.webContents.getURL().includes("till.html")
const tellOldTill = () => { if (onOldTill()) win.webContents.send("till:status", tillStatus()) }

async function refreshCatalog() {
  const r = await api("/admin/kc/counter/offline").catch(() => null)
  if (r && r.ok) { writeJson(CATALOG(), await r.json()); lastCatalog = Date.now() }
}
let sending = false // one send at a time: two at once used to book a sale twice
async function sendSales() {
  if (sending) return
  sending = true
  try { await sendSalesNow() } finally { sending = false }
}
async function sendSalesNow() {
  const first = pickBatch(queue().pending, 20)
  if (!first.length) { syncProblem = ""; return }
  const sales = first.map((s) => ({ offline_id: s.offline_id, receipt_no: s.receipt_no, sold_at: s.sold_at, discount: s.discount || null, payment: s.payment, transaction_id: s.transaction_id || null, payable: s.payable,
    items: s.items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity, unit_price: i.unit_price })) }))
  const r = await api("/admin/kc/counter/offline", { method: "POST", body: JSON.stringify({ sales }) }).catch(() => null)
  if (!r) return
  if (r.status === 401) { syncProblem = server.refusal()?.message || "This computer is not signed in. Open Settings."; return }
  if (!r.ok) { syncProblem = `The shop's server refused them (${r.status}). They stay saved here.`; return }
  const { results } = await r.json()
  const q = queue() // read again: a sale may have been made while this was being sent
  const failed = []
  for (const res of results) {
    const at = q.pending.findIndex((s) => s.offline_id === res.offline_id)
    if (at < 0) continue
    if (res.order_id) { const [s] = q.pending.splice(at, 1); q.sent = [{ receipt_no: s.receipt_no, order: res.display_id, total: res.total, notes: res.notes || [] }, ...q.sent].slice(0, 200) }
    else { q.pending[at].error = res.error; failed.push(`${q.pending[at].receipt_no}: ${res.error}`) }
  }
  saveQueue(q)
  syncProblem = failed.length ? `Not sent: ${failed[0]}` : ""
}
/** Every 20 seconds: is the shop reachable? If so, send what is waiting and refresh the catalogue now and then. */
async function tick() {
  if (!settings().server) return
  const ok = await net.fetch(`${settings().server}/health`, { signal: AbortSignal.timeout(6000) }).then((r) => r.ok, () => false)
  misses = ok ? 0 : misses + 1
  const was = online
  online = ok || misses < 2 // one missed check is not an outage
  if (ok && server.device()) {
    asked = false
    await sendSales().catch(() => {})
    if (Date.now() - lastCatalog > 5 * 60_000) await refreshCatalog().catch(() => {})
  } else if (!online && was && !asked && settings().mode === "counter" && win && !onOldTill() && !onLock() && readJson(CATALOG(), null)?.items?.length) {
    asked = true
    const { response } = await dialog.showMessageBox(win, { type: "warning", buttons: ["Switch to the offline till", "Stay here"], defaultId: 0, cancelId: 1, title: "No internet",
      message: "The internet is down.", detail: "The offline till keeps selling and saves each sale on this computer. A sale you were in the middle of has to be scanned again." })
    if (response === 0) offlineTill()
  }
  if (was !== online) { tellWindows(); tellLock() }
  if (ok && Date.now() - lastPeople > 5 * 60_000) { lastPeople = Date.now(); await refreshPeople().catch(() => {}) }
  tellOldTill()
}

function receiptHtml(sale) {
  const c = readJson(CATALOG(), {})
  const st = c.store || { name: "KeenCares" }
  const tax = c.tax || { on: false }
  const e = (t) => String(t ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]))
  const t = totals(sale.items.map((i) => ({ price: i.unit_price, quantity: i.quantity, tax_rate: i.tax_rate })), sale.discount, tax)
  const when = new Date(sale.sold_at).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
  const row = (a, b, cls = "") => `<div class="r ${cls}"><span>${a}</span><span>${b}</span></div>`
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;font:12px/1.35 "Segoe UI",Arial,sans-serif;color:#000}
    .page{width:80mm;padding:4mm 4mm 8mm}.h{text-align:center;border-bottom:1px dashed #000;padding-bottom:2mm;margin-bottom:2mm}.n{font-size:18px;font-weight:900}
    .r{display:flex;justify-content:space-between;gap:8px}.t{font-size:16px;font-weight:900;border-top:1px dashed #000;border-bottom:1px dashed #000;padding:1.5mm 0;margin:1.5mm 0}
    table{width:100%;border-collapse:collapse;margin:2mm 0;border-top:1px dashed #000;border-bottom:1px dashed #000}td{padding:1.2mm 0;vertical-align:top}.m{color:#333}.f{text-align:center;margin-top:3mm}@page{margin:0}
  </style></head><body data-paper="80"><section class="page">
    <div class="h"><div class="n">${e(st.name)}</div>${st.phone ? `<div>${e(st.phone)}</div>` : ""}${tax.on && tax.number ? `<div>${e(tax.name)} no. ${e(tax.number)}</div>` : ""}</div>
    ${row(`Receipt ${e(sale.receipt_no)}`, e(when))}
    <table><tbody>${sale.items.map((i) => `<tr><td>${e(i.title)}<div class="m">${i.quantity} × ${taka(i.unit_price)}</div></td><td style="text-align:right">${taka(i.unit_price * i.quantity)}</td></tr>`).join("")}</tbody></table>
    ${row("Items", taka(t.items))}
    ${t.discount ? row("Discount", "−" + taka(t.discount)) : ""}
    ${t.tax ? row(e(tax.name) + (tax.included ? " (included in the prices)" : ""), taka(t.tax)) : ""}
    ${row("Total", taka(t.payable), "t")}
    ${row("Paid by", { cash: "Cash", bkash: "bKash", card: "Card" }[sale.payment])}
    ${sale.transaction_id ? row("bKash TrxID", e(sale.transaction_id)) : ""}
    ${sale.received != null ? row("Cash received", taka(sale.received)) + row("Change", taka(Math.max(0, sale.received - t.payable))) : ""}
    <div class="f">Thank you. 100% original products.<br>Keep this receipt for returns: give its number, ${e(sale.receipt_no)}.${st.web ? `<br>${e(st.web)}` : ""}</div>
  </section></body></html>`
}
async function printOfflineReceipt(sale) {
  if (process.env.KC_SMOKE || process.env.KC_REHEARSE) return // the self-checks never print
  const html = receiptHtml(sale)
  const url = "data:text/html;charset=utf-8," + encodeURIComponent(html)
  const device = await receiptDevice()
  if (device) {
    const page = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
    try {
      await page.loadURL(url)
      const h = await page.webContents.executeJavaScript(`document.querySelector(".page").getBoundingClientRect().height`)
      await new Promise((res, rej) => page.webContents.print({ silent: true, deviceName: device, printBackground: true, margins: { marginType: "none" }, pageSize: { width: 80000, height: Math.max(1000, Math.round(h * 264.583)) } }, (ok, why) => (ok ? res() : rej(new Error(why)))))
    } finally { page.destroy() }
    return
  }
  const page = new BrowserWindow({ width: 420, height: 720, autoHideMenuBar: true, webPreferences: { sandbox: true } })
  await page.loadURL(url)
  page.webContents.print({ printBackground: true }, () => page.destroy())
}

/* ---------- windows ---------- */
const WEB = { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true }

function openMain() {
  const counter = settings().mode === "counter"
  const placed = placeOnScreen(store.get("window", null), screen.getAllDisplays().map((d) => d.workArea))
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 900, minHeight: 600, ...(placed || {}),
    fullscreen: counter && !process.env.KC_SMOKE && !process.env.KC_REHEARSE && !process.env.KC_WINDOWED,
    autoHideMenuBar: counter,
    backgroundColor: "#F4F8F1",
    title: "KeenCares",
    icon: APP_ICON,
    webPreferences: WEB,
  })
  if (store.get("window", null)?.maximized) win.maximize()
  remember(win, store)
  win.webContents.setWindowOpenHandler(openHandler)
  win.webContents.on("did-create-window", trackCustomer)
  // stay on the till or the shop's own server; anything else opens in the normal browser
  win.webContents.on("will-navigate", (e, url) => { if (!ours(url) && !url.startsWith("file:")) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url) } })
  // the back office could not be reached: the till still works, or say so with Try again and Settings
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3 || String(url).startsWith("file:") || isTill(url)) return
    if (settings().mode === "counter") win.loadURL(TILL_URL); else win.loadFile("offline.html", { query: { server: settings().server } })
  })
  // a crashed or frozen page reloads by itself, at most three times a minute (then it stays, so a loop is visible)
  const crashes = []
  win.webContents.on("render-process-gone", (_e, details) => {
    if (details.reason === "clean-exit") return
    const now = Date.now()
    while (crashes.length && now - crashes[0] > 60_000) crashes.shift()
    crashes.push(now)
    if (crashes.length <= 3) win.webContents.reload()
  })
  win.webContents.on("did-finish-load", tellWindows)
  // the back office's own pages that do not belong in the app: Medusa's Log out (to the lock screen, or a choice
  // when nobody has a PIN) and the admin's till page (the app's own till instead)
  const watch = (_e, url) => {
    let u
    try { u = new URL(url) } catch { return }
    if (u.origin !== settings().server) return
    if (u.pathname === "/app/login" && !lockedNow) loggedOut()
    else if (u.pathname === "/app/counter") goTill()
  }
  win.webContents.on("did-navigate", watch)
  win.webContents.on("did-navigate-in-page", watch)
  win.on("closed", () => { win = null })
  if (lockedNow) win.loadFile("lock.html")
  else if (process.env.KC_TILL) win.loadFile("till.html")
  else if (counter) win.loadURL(TILL_URL)
  else openBackOffice()
  if (process.env.KC_SMOKE) smoke()
}

/** The admin on the server, in this window, signed in as the person (or this computer's login). */
async function openBackOffice(page) {
  if (!win) return openMain()
  if (lockedNow) return lock(lockReason)
  await server.signInSession((u, init) => session.defaultSession.fetch(u, init)).catch(() => false)
  win.loadURL(backOffice(page))
}

/** Medusa's "Log out" in the back office: lock when staff have PINs, else say what signing out means here. */
let askingLogout = false
async function loggedOut() {
  if (server.pinsOn()) return lock("signed_out")
  if (askingLogout) return
  askingLogout = true
  try {
    const { response } = await dialog.showMessageBox(win, { type: "question", buttons: ["Back to work", "Set up staff PINs", "Sign this computer out…"], defaultId: 0, cancelId: 0, title: "Log out",
      message: "This computer stays signed in to the shop.", detail: "To let each person sign in with their own PIN (and lock the till when they walk away), give staff PINs on Shop settings > Staff and cashiers. To stop using this computer for the shop, sign it out." })
    if (response === 2 && await forgetComputer()) return
    if (response === 1) return openBackOffice("/app/shop-settings?s=staff")
    return settings().mode === "counter" ? goTill() : openBackOffice()
  } finally { askingLogout = false }
}

function openSetup() {
  if (setupWin) return setupWin.focus()
  setupWin = new BrowserWindow({ width: 640, height: 800, minWidth: 560, minHeight: 640, parent: win || undefined, modal: !!win, autoHideMenuBar: true, backgroundColor: "#0D331D", icon: APP_ICON, webPreferences: WEB })
  setupWin.loadFile("setup.html")
  if (process.env.KC_SMOKE && !server.device()) setupWin.webContents.once("did-finish-load", () => setTimeout(async () => { fs.writeFileSync(process.env.KC_SMOKE, (await setupWin.webContents.capturePage()).toPNG()); app.exit(0) }, 1500))
  // closed before "Open the till": nothing is open, so the app ends (it may have signed in already; the next start opens the till)
  setupWin.on("closed", () => { setupWin = null; if (!win) app.quit() })
}

/* ---------- the lock (staff PINs: lock.html, backend/src/lib/staff-pin.ts) ---------- */
// lockedNow is set at start when staff have PINs and by lock(); only a right PIN (or the last PIN being removed)
// clears it. While locked the till's calls to the shop are refused and the back office is signed out.
let lockedNow = false
let lockReason = ""
const onLock = () => !!win && !win.isDestroyed() && win.webContents.getURL().includes("lock.html")
const lockInfo = () => ({
  people: store.get("people", []) || [], online, reason: lockReason, lang: settings().lang || "en", version: app.getVersion(),
  computer: server.device()?.name || "", shop: settings().server.replace(/^https?:\/\//, ""),
  offlineTill: !!readJson(CATALOG(), null)?.items?.length,
})
const tellLock = () => { if (onLock()) win.webContents.send("lock:state", lockInfo()) }

/** Signs the back office out of this window (the next person signs it in as themselves). */
async function signOutBackOffice() {
  const at = settings().server
  if (!at) return
  await session.defaultSession.fetch(at + "/auth/session", { method: "DELETE" }).catch(() => {})
  await session.defaultSession.clearStorageData({ origin: at, storages: ["cookies"] }).catch(() => {})
}

/** Locks the app: forgets the person, signs the back office out, closes other windows, shows the lock screen. */
async function lock(reason = "") {
  if (!server.pinsOn()) return explainPins()
  lockedNow = true
  lockReason = reason
  server.lock()
  for (const w of BrowserWindow.getAllWindows()) if (w !== win && w !== setupWin && !w.isDestroyed()) w.close()
  await signOutBackOffice()
  if (!win) return openMain()
  if (win.isFullScreen() && settings().mode !== "counter") win.setFullScreen(false)
  win.loadFile("lock.html")
  menu()
}

/** After a right PIN: the till (counter) or the back office (owner), signed in as that person. */
async function unlocked() {
  lockedNow = false
  lockReason = ""
  menu()
  if (settings().mode === "counter") return win?.loadURL(TILL_URL)
  return openBackOffice()
}

/** Lock pressed while nobody has a PIN: say how to get one. */
async function explainPins() {
  const { response } = await dialog.showMessageBox(win || undefined, { type: "info", buttons: ["Set up staff PINs", "OK"], defaultId: 0, cancelId: 1, title: "Lock",
    message: "Nobody has a till PIN yet.", detail: "Give each person a PIN on Shop settings > Staff and cashiers. Then this computer starts locked, each person unlocks it with their own PIN, and every sale is booked to the right person." })
  if (response === 0) openBackOffice("/app/shop-settings?s=staff")
}

/** Who may sign in here, from the server (kept for when the internet is down). The last PIN removed = no lock. */
async function refreshPeople() {
  if (!server.device()) return
  const had = server.pinsOn()
  await server.people().catch(() => null)
  if (lockedNow && !server.pinsOn()) return unlocked()
  if (had !== server.pinsOn()) menu()
  tellLock()
}

/** Locks after the chosen idle minutes, and when the computer sleeps or its screen is locked. */
function watchIdle() {
  setInterval(() => {
    const mins = Number(settings().lockAfter) || 0
    if (!mins || lockedNow || !server.pinsOn() || setupWin) return
    if (powerMonitor.getSystemIdleTime() >= mins * 60) lock("idle")
  }, 15_000)
  const away = () => { if (!lockedNow && server.pinsOn()) lock("away") }
  powerMonitor.on("lock-screen", away)
  powerMonitor.on("suspend", away)
}

/** The till, unless the app is locked (then the lock screen). */
const goTill = () => { if (lockedNow) return lock(lockReason); handOverCustomer(); return win?.loadURL(TILL_URL) }

/** "Sign this computer out": forget its key; the next start asks for a staff login again. */
async function forgetComputer(parent) {
  const n = queue().pending.length
  const { response } = await dialog.showMessageBox(parent || win || undefined, { type: "warning", buttons: ["Sign this computer out", "Cancel"], defaultId: 1, cancelId: 1, title: "Sign this computer out",
    message: "Sign this computer out of the shop?", detail: `It forgets its sign-in and the staff list. Selling here needs a staff login again.${n ? ` ${n} offline sale${n === 1 ? " is" : "s are"} still waiting and will be sent after it is set up again.` : ""} The owner can also switch it off on Shop settings > Till computers.` })
  if (response !== 0) return false
  await signOutBackOffice()
  server.forget()
  lockedNow = false
  const old = win
  win = null
  old?.destroy()
  setupWin?.close()
  setTimeout(openSetup, 100)
  return true
}

/* ---------- what each page may ask for ---------- */
const local = (e) => e.senderFrame?.url.startsWith("file:")
const fromTill = (e) => isTill(e.senderFrame?.url || "")
const tillOrLocal = (e) => local(e) || fromTill(e)
const anyOurs = (e) => local(e) || ours(e.senderFrame?.url || "")

ipcMain.handle("settings:get", async (e) => {
  if (!local(e)) return null
  const printers = await e.sender.getPrintersAsync().catch(() => [])
  const d = server.device()
  return {
    settings: settings(), registered: !!d, computer: d?.name || "", user: server.user(),
    printers: printers.map((p) => ({ name: p.name, label: p.displayName || p.name, isDefault: !!p.isDefault })), version: app.getVersion(),
    suggestedName: computerName(), lang: settings().lang || (app.getLocale().toLowerCase().startsWith("bn") ? "bn" : "en"),
    mac: MAC, locked: lockedNow, pins: (store.get("people", []) || []).length, lockChoices: LOCK_CHOICES,
  }
})

/* ---------- first-run steps (setup.html) ---------- */
// the self-checks (and a scripted run of the steps) never print or open a real drawer
const noHardware = () => !!(process.env.KC_SMOKE || process.env.KC_REHEARSE || process.env.KC_NO_HARDWARE)
// "Sirajuls-MacBook-Pro.local" reads badly on the owner's list of till computers: "Sirajuls MacBook Pro"
function computerName() {
  const raw = require("node:os").hostname().replace(/\.(local|lan|home)$/i, "")
  return raw.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Counter PC"
}
// is this the shop's server? (the address step checks while it is typed)
ipcMain.handle("setup:check", async (e, address) => {
  if (!local(e)) return { error: "Not allowed" }
  const at = origin(address)
  if (!at) return { error: "bad_address" }
  try {
    const r = await net.fetch(at + "/health", { signal: AbortSignal.timeout(8000) })
    return r.ok ? { ok: true, at } : { error: "not_shop", at }
  } catch (err) { return { error: "unreachable", at, detail: connectProblem(err) } }
})
// sign in during the steps (not at the end), so a wrong password shows on the sign-in step
ipcMain.handle("setup:signin", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  if (!input?.email || !input?.password) return { error: "Type the e-mail and the password." }
  const r = await server.register({ address: input.address, email: input.email, password: input.password, name: String(input.computer || "").trim() || computerName() })
  return r.error ? r : { ok: true, user: r.user, server: server.server() }
})
ipcMain.handle("setup:printer", async (e, input) => {
  if (!local(e)) return null
  // "" is the computer's default printer, "ask" means no printer of its own
  const printer = String(input?.printer || "")
  const name = printer === ASK ? "" : printer || ((await e.sender.getPrintersAsync().catch(() => [])).find((p) => p.isDefault)?.name || "")
  return receiptPrinterHealth(name, String(input?.drawer || ""), () => e.sender.getPrintersAsync())
})
// the shop's own test receipt (the made-up sale with a ruler across the printing width), sent to the chosen printer
ipcMain.handle("setup:test-print", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  if (!server.device()) return { error: "Sign in first." }
  const url = `${server.server()}/admin/kc/print?doc=receipt&test=1`
  const chosen = String(input?.printer || "")
  const printer = chosen === ASK ? "" : chosen || ((await e.sender.getPrintersAsync().catch(() => [])).find((p) => p.isDefault)?.name || "")
  if (noHardware()) return { ok: true }
  if (!printer) {
    const page = new BrowserWindow({ width: 420, height: 720, autoHideMenuBar: true, webPreferences: { sandbox: true } })
    page.loadURL(viaTill(url))
    page.webContents.once("did-finish-load", () => page.webContents.print({ printBackground: true }, () => {}))
    return { ok: true, dialog: true }
  }
  try { await printSilently(url, printer); return { ok: true } } catch (err) { return { error: err.message } }
})
ipcMain.handle("setup:test-drawer", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  const target = String(input?.drawer || "").trim() || String(input?.printer || "")
  if (!target) return { error: "Choose the receipt printer the drawer is plugged into, or type the drawer's network address." }
  if (noHardware()) return { ok: true }
  try { await sendRaw(target, DRAWER_PULSE); return { ok: true } } catch (err) { return { error: err.message } }
})
ipcMain.handle("setup:lang", (e, lang) => { if (local(e)) savePrefs({ lang: lang === "bn" ? "bn" : "en" }) })
ipcMain.handle("settings:save", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  const at = origin(input?.server)
  if (!at) return { error: "That does not look like the shop's address. Use the one you open the admin with, such as api.keencares.com." }
  // a new address, or a sign-in typed: register this computer with the shop (a staff login, once)
  if (at !== settings().server || !server.device() || input.email) {
    if (!input.email || !input.password) return { error: "Sign in with the staff login that will use this computer.", needSignIn: true }
    const r = await server.register({ address: at, email: input.email, password: input.password, name: input.computer || require("node:os").hostname() })
    if (r.error) return r
  }
  const lockAfter = LOCK_CHOICES.includes(Number(input.lockAfter)) ? Number(input.lockAfter) : settings().lockAfter
  savePrefs({ mode: input.mode === "owner" ? "owner" : "counter", receiptPrinter: String(input.receiptPrinter || ""), labelPrinter: String(input.labelPrinter || ""), drawerAddress: String(input.drawerAddress || "").trim().slice(0, 200), lockAfter })
  // the counter PC opens the till by itself when the computer starts
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings().mode === "counter" })
  const old = win
  openMain()
  old?.destroy()
  setupWin?.close()
  tick().catch(() => {})
  return { ok: true }
})
/* the till and the back office: the cash drawer and the printer's state (nothing that reads or changes the settings) */
ipcMain.handle("desktop:drawer", async (e) => {
  if (!anyOurs(e)) return { error: "Not allowed" }
  if (noHardware()) return { ok: true }
  try { await sendRaw(settings().drawerAddress || namedReceiptPrinter(), DRAWER_PULSE); return { ok: true } } catch (err) { return { error: err.message } }
})
ipcMain.handle("desktop:printer", async (e) => {
  if (!anyOurs(e)) return null
  return receiptPrinterHealth(await receiptDevice(e.sender), settings().drawerAddress, () => e.sender.getPrintersAsync())
})
/* the till inside the app: its state, the update, the back office, settings */
ipcMain.handle("desktop:state", (e) => (fromTill(e) ? state() : null))
ipcMain.handle("desktop:update-check", (e) => { if (fromTill(e)) updates.check() })
ipcMain.handle("desktop:update-restart", (e) => { if (fromTill(e)) { app.kcQuitting = true; updates.restart() } })
ipcMain.handle("desktop:back-office", (e, page) => { if (fromTill(e)) openBackOffice(page) })
ipcMain.handle("desktop:settings", (e) => { if (tillOrLocal(e)) openSetup() })
/* the old offline till */
ipcMain.handle("till:load", (e) => (local(e) ? { catalog: readJson(CATALOG(), null), status: tillStatus(), customer: takeCustomer() } : null))
ipcMain.handle("till:sell", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  if (!Array.isArray(input?.items) || !input.items.length || !["cash", "bkash", "card"].includes(input.payment)) return { error: "This sale is not complete." }
  const q = queue()
  const d = new Date()
  const sale = {
    offline_id: crypto.randomUUID(),
    receipt_no: `OFF-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}-${q.next}`,
    sold_at: d.toISOString(),
    items: input.items.map((i) => ({ variant_id: String(i.variant_id), quantity: Math.max(1, Math.floor(Number(i.quantity))), unit_price: Number(i.unit_price), title: String(i.title || ""), tax_rate: Number(i.tax_rate) || 0 })),
    discount: Math.max(0, Math.floor(Number(input.discount) || 0)), payment: input.payment, transaction_id: input.transaction_id ? String(input.transaction_id).slice(0, 40) : null,
    payable: Number(input.payable), received: input.received == null ? null : Number(input.received),
  }
  try { saveQueue({ ...q, next: q.next + 1, pending: [...q.pending, sale] }) } catch (err) { return { error: `The sale could not be saved on this computer (${err.message}). Do not hand over the goods.` } }
  printOfflineReceipt(sale).catch(() => {})
  tellOldTill()
  if (online) sendSales().then(tellOldTill, () => {})
  return { receipt_no: sale.receipt_no }
})
ipcMain.handle("till:reprint", (e, receiptNo) => {
  if (!local(e)) return
  const sale = queue().pending.find((s) => s.receipt_no === receiptNo)
  if (sale) printOfflineReceipt(sale).catch(() => {})
})
ipcMain.handle("till:online", (e) => { if (local(e)) goTill() })
ipcMain.handle("app:retry", (e) => { if (local(e)) (settings().mode === "counter" ? goTill() : openBackOffice()) })
ipcMain.handle("app:settings", (e) => { if (local(e)) openSetup() })
// Settings > "Sign this computer out" (not from the lock screen: a locked computer stays the shop's)
ipcMain.handle("app:forget", async (e) => (local(e) && !lockedNow ? forgetComputer(setupWin) : false))
ipcMain.handle("app:staff-pins", (e) => { if (local(e) && !lockedNow) { setupWin?.close(); openBackOffice("/app/shop-settings?s=staff") } })
/* the lock screen */
const onLockPage = (e) => local(e) && String(e.senderFrame?.url || "").includes("lock.html")
ipcMain.handle("lock:get", (e) => (onLockPage(e) ? lockInfo() : null))
ipcMain.handle("lock:unlock", async (e, input) => {
  if (!onLockPage(e)) return { error: "Not allowed" }
  const r = await server.unlock(String(input?.id || ""), String(input?.pin || ""))
  if (r.ok) setTimeout(unlocked, 400) // the page says "Welcome" for a moment
  return r
})
ipcMain.handle("lock:own-pin", async (e, input) => {
  if (!onLockPage(e)) return { error: "Not allowed" }
  const r = await server.setOwnPin({ email: input?.email, password: input?.password, pin: input?.pin })
  if (r.ok) setTimeout(unlocked, 600)
  tellLock()
  return r
})
ipcMain.handle("lock:offline", (e) => { if (onLockPage(e) && readJson(CATALOG(), null)?.items?.length) offlineTill() })
ipcMain.handle("lock:lang", (e, lang) => { if (onLockPage(e)) savePrefs({ lang: lang === "bn" ? "bn" : "en" }) })
ipcMain.handle("lock:settings", (e) => { if (onLockPage(e)) openSetup() })
/* the till and the back office: lock, go back to the till, who is signed in */
// the Lock / Log out button: with staff PINs it locks; without any it asks (back to work, set up PINs, sign the computer out)
ipcMain.handle("desktop:lock", (e) => { if (anyOurs(e)) return server.pinsOn() ? lock("") : loggedOut() })
ipcMain.handle("desktop:till", (e) => { if (anyOurs(e)) goTill() })
// the full till's "Open the offline till" button (no internet), and its customer screen opening again after a switch
ipcMain.handle("desktop:offline", (e) => {
  if (!anyOurs(e)) return { error: "Not allowed" }
  if (!readJson(CATALOG(), null)?.items?.length) return { error: "No product list is saved on this computer yet, so the offline till cannot sell." }
  offlineTill()
  return { ok: true }
})
ipcMain.handle("desktop:take-customer", (e) => (anyOurs(e) ? takeCustomer() : false))
ipcMain.handle("desktop:who", (e) => {
  if (!anyOurs(e) || e.sender !== win?.webContents) return null
  const u = server.user()
  return { name: u?.name || u?.email || "", role: u?.role || "", color: u?.color || "", mac: MAC, pinsOn: server.pinsOn(), lang: settings().lang || "en" }
})

/* ---------- menu ---------- */
function menu() {
  const item = (label, accelerator, click) => ({ label, accelerator, click })
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
    // on a Mac the first menu is already "KeenCares" (the app's own), so this one is "Shop"
    { label: MAC ? "Shop" : "KeenCares", submenu: [
      item("Till", "CmdOrCtrl+1", () => goTill()),
      item("Back office", "CmdOrCtrl+2", () => openBackOffice()),
      item("Offline till", "CmdOrCtrl+3", () => offlineTill()),
      { type: "separator" },
      { label: server?.pinsOn() ? "Lock / switch person" : "Log out…", accelerator: "CmdOrCtrl+L", enabled: !lockedNow, click: () => (server.pinsOn() ? lock("") : loggedOut()) },
      { type: "separator" },
      item("Back", process.platform === "darwin" ? "Cmd+[" : "Alt+Left", () => win?.webContents.navigationHistory.canGoBack() && win.webContents.navigationHistory.goBack()),
      item("Forward", process.platform === "darwin" ? "Cmd+]" : "Alt+Right", () => win?.webContents.navigationHistory.canGoForward() && win.webContents.navigationHistory.goForward()),
      { type: "separator" },
      item("Settings…", "CmdOrCtrl+,", openSetup),
      item("Check for updates", null, () => updates.check()),
      item("Reload", "CmdOrCtrl+R", () => win?.webContents.reload()),
      // not F11: the till keeps that key free for the browser, and here it would fight the admin's own keys
      item("Full screen", process.platform === "darwin" ? "Ctrl+Cmd+F" : "Alt+Enter", () => win?.setFullScreen(!win.isFullScreen())),
      ...(MAC ? [] : [{ type: "separator" }, { role: "quit" }]),
    ] },
    { role: "editMenu" },
    { label: "View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, ...(app.isPackaged ? [] : [{ type: "separator" }, { role: "toggleDevTools" }])] },
    { role: "help", submenu: [
      item("Keyboard shortcuts", MAC ? "Cmd+/" : "Ctrl+/", shortcuts),
      item("Open the shop's admin in the browser", null, () => settings().server && shell.openExternal(settings().server + "/app")),
      ...(MAC ? [] : [{ type: "separator" }, item("About KeenCares", null, () => app.showAboutPanel())]),
    ] },
  ]))
}

function shortcuts() {
  const k = MAC ? "⌘" : "Ctrl+"
  dialog.showMessageBox(win || undefined, { type: "info", buttons: ["OK"], title: "Keyboard shortcuts", message: "Keyboard shortcuts",
    detail: [
      `${k}1  The till`, `${k}2  The back office`, `${k}3  The offline till`, `${k}L  Lock / switch person`, `${k},  Settings`,
      "", "At the till:", "F2  The next step (pay, confirm)", "Enter  Pay / confirm / print the receipt", "F7 / F8 / F9  Cash / bKash / card",
      "F4  Return", "F10  Close the day", "+ / −  Change the last line", "3*  Three of the next product", "Esc  Go back",
    ].join("\n") })
}

/* ---------- start ---------- */
if (!app.requestSingleInstanceLock()) app.quit()
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })

app.whenReady().then(async () => {
  // the installed app takes its icon from the build; started from the code (npm start) the Dock showed Electron's
  if (process.platform === "darwin" && app.dock) app.dock.setIcon(APP_ICON)
  // the till's data lives in an encrypted database; without a password store the app refuses to run unprotected
  try {
    store = openStore(app.getPath("userData"), safeStorage, require("better-sqlite3-multiple-ciphers"))
  } catch (e) {
    dialog.showErrorBox("KeenCares cannot open", e instanceof StoreProblem ? e.message : `The till's database could not be opened: ${e.message}`)
    return app.exit(1)
  }
  moveOldSettings()
  server = createServer({ store, fetch: (u, init) => net.fetch(u, init), version: app.getVersion() })
  updates = createUpdates({ autoUpdater: require("electron-updater").autoUpdater, app, log: (m) => console.log(m), tell: () => tellWindows() })
  // while locked the till's calls to the shop are refused (the lock screen covers the till anyway)
  const forward = forwarder(server)
  const locked = () => new Response(JSON.stringify({ type: "locked", message: "The till is locked. Type your PIN." }), { status: 401, headers: { "content-type": "application/json" } })
  protocol.handle(SCHEME, handler({ root: TILL_ROOT, forward: (request, url) => (lockedNow && !url.pathname.startsWith("/static/") ? locked() : forward(request, url)), offline: null }))
  menu()
  const ses = session.defaultSession
  // A serial barcode scanner, with no chooser: the saved port if it is plugged in, otherwise the first one.
  ses.on("select-serial-port", (event, ports, _wc, done) => {
    event.preventDefault()
    const pick = ports.find((p) => p.portName === settings().scannerPort) || ports[0]
    if (pick && pick.portName !== settings().scannerPort) savePrefs({ scannerPort: pick.portName })
    done(pick ? pick.portId : "")
  })
  // only the shop's own pages may touch a device, and only a serial one
  const trusted = (o) => o === `${SCHEME}://app` || o === settings().server
  ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => (permission === "serial" ? trusted(requestingOrigin) : permission === "clipboard-sanitized-write"))
  ses.setDevicePermissionHandler((d) => d.deviceType === "serial" && trusted(d.origin))
  ses.setPermissionRequestHandler((_wc, permission, allow) => allow(permission === "clipboard-sanitized-write"))

  if (process.env.KC_REHEARSE) {
    asked = true
    return require("./rehearse")(app, {
      use: (next) => savePrefs(next),
      open: openMain, reload: () => win.loadURL(TILL_URL), url: () => win.webContents.getURL(), run: (js) => win.webContents.executeJavaScript(js),
      tick, refreshCatalog, catalog: () => readJson(CATALOG(), null), queue, status: tillStatus,
    })
  }
  app.setAboutPanelOptions({ applicationName: "KeenCares", applicationVersion: app.getVersion(), copyright: "KeenCares · keencares.com", website: "https://keencares.com" })
  server.onLocked((why) => lock(why))
  // staff with PINs: start locked (the list is kept, so this works without internet too)
  if (server.device()) {
    await Promise.race([server.people().catch(() => null), new Promise((r) => setTimeout(r, 4000))])
    lockedNow = server.pinsOn()
    menu()
  }
  if (server.device()) openMain(); else openSetup()
  watchIdle()
  updates.start()
  setInterval(() => tick().catch(() => {}), 20_000)
  setTimeout(() => tick().catch(() => {}), 4000)
  app.on("activate", () => { if (!win && !setupWin) (server.device() ? openMain : openSetup)() })
})
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit() })
// closing the app does not lose sales (they are saved), but say so when some are still waiting
app.on("before-quit", (e) => {
  const n = server?.device() && !process.env.KC_SMOKE && !process.env.KC_REHEARSE ? queue().pending.length : 0
  if (!n || app.kcQuitting) return
  e.preventDefault()
  dialog.showMessageBox({ type: "warning", buttons: ["Quit", "Keep it open"], defaultId: 1, cancelId: 1, title: "Sales not sent yet",
    message: `${n} sale${n === 1 ? " is" : "s are"} still waiting to be sent to the shop.`, detail: "They are saved on this computer and will be sent the next time the app is open with internet." })
    .then(({ response }) => { if (response === 0) { app.kcQuitting = true; app.quit() } })
})
app.on("will-quit", () => { try { store?.close() } catch {} })

/* ---------- a self-check for developers: KC_SMOKE=out.png electron . ---------- */
// Opens the window, waits for it to draw, saves a picture and what it found, then quits.
function smoke() {
  const done = async (note) => {
    const png = await win.webContents.capturePage()
    fs.writeFileSync(process.env.KC_SMOKE, png.toPNG())
    const text = await win.webContents.executeJavaScript("document.body.innerText.slice(0, 200)").catch(() => "")
    const printers = await win.webContents.getPrintersAsync().catch(() => [])
    console.log(JSON.stringify({ note, url: win.webContents.getURL(), text, printers: printers.map((p) => p.name), state: state() }))
    app.exit(0)
  }
  win.webContents.once("did-finish-load", () => setTimeout(() => done("loaded"), Number(process.env.KC_SMOKE_WAIT || 6000)))
  setTimeout(() => done("timeout"), 40000)
}
