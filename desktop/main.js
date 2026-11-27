// KeenCares desktop: a window around the admin that lives on the server (/app). Every screen stays in the backend,
// so admin changes show up here without a new release. This file adds only what a browser tab cannot do:
//   - receipts and barcode labels print straight to the chosen printer, with no dialog
//   - a serial barcode scanner connects by itself, with no "allow this device" prompt
//   - the counter PC opens on the till, full screen, when the computer starts
//   - when the internet is down the counter keeps selling from a copy of the catalogue (see "the offline till" below)
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session } = require("electron")
const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")
const { totals, taka } = require("./till-math")
const { pickBatch, readQueue } = require("./till-queue")

/* ---------- settings: one small file in the user's app-data folder ---------- */
const FILE = () => path.join(app.getPath("userData"), "settings.json")
// mode "counter" = the till PC; "owner" = the owner's computer (dashboard, normal printing)
const DEFAULTS = { server: "", mode: "counter", receiptPrinter: "", labelPrinter: "", scannerPort: "" }
const read = () => { try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE(), "utf8")) } } catch { return { ...DEFAULTS } } }
const write = (next) => { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify(next, null, 2)) }
let settings = DEFAULTS

/** "keencares.com", "http://192.168.0.10:9000/" -> a clean origin, or null when it is not an address. */
function origin(text) {
  const raw = String(text || "").trim()
  if (!raw) return null
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    return u.protocol === "http:" || u.protocol === "https:" ? u.origin : null
  } catch { return null }
}
const home = () => `${settings.server}/app/${settings.mode === "counter" ? "counter" : "dashboard"}`
const ours = (url) => { try { return new URL(url).origin === settings.server } catch { return false } }

let win = null
let setupWin = null

/* ---------- printing ---------- */
// The admin opens its print pages (receipt, invoice, labels) with window.open. Here those are caught: a receipt or a
// label goes to its own printer silently when one is chosen in Settings; everything else prints the usual way.
const PRINT = /^\/admin\/kc\/print(\/barcodes)?$/
function printerFor(url) {
  const u = new URL(url)
  if (u.pathname.endsWith("/barcodes")) return settings.labelPrinter
  return u.searchParams.get("doc") === "receipt" ? settings.receiptPrinter : ""
}
async function printSilently(url, deviceName) {
  const u = new URL(url)
  u.searchParams.delete("auto") // the page would open the print dialog by itself
  const page = new BrowserWindow({ show: false, webPreferences: { sandbox: true } })
  try {
    await page.loadURL(u.toString())
    // a receipt is as long as its content: measure the paper instead of assuming a page size
    const size = await page.webContents.executeJavaScript(`(() => { const p = document.querySelector(".page"); const r = (p || document.body).getBoundingClientRect(); return { w: r.width, h: r.height } })()`)
    const microns = (px) => Math.max(1000, Math.round(px * 264.583))
    await new Promise((resolve, reject) =>
      page.webContents.print(
        { silent: true, deviceName, printBackground: true, margins: { marginType: "none" }, pageSize: { width: microns(size.w), height: microns(size.h) } },
        (ok, reason) => (ok ? resolve() : reject(new Error(reason || "The printer did not accept the page")))
      )
    )
  } finally { page.destroy() }
}
function openHandler({ url }) {
  if (!ours(url)) { shell.openExternal(url); return { action: "deny" } }
  const device = PRINT.test(new URL(url).pathname) ? printerFor(url) : ""
  if (!device) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { sandbox: true } } }
  printSilently(url, device).catch((e) => {
    // never lose a receipt: if silent printing fails, show the page so it can be printed by hand
    const fallback = new BrowserWindow({ autoHideMenuBar: true, webPreferences: { sandbox: true } })
    fallback.loadURL(url)
    win?.webContents.executeJavaScript(`console.warn(${JSON.stringify("[desktop] silent print failed: " + e.message)})`).catch(() => {})
  })
  return { action: "deny" }
}

/* ---------- the offline till ---------- */
// While online, a copy of the catalogue (products, prices, the tax rule) is kept on this computer. When the shop's
// server cannot be reached, the counter sells from that copy on a page of its own (till.html); each sale is saved
// in a file here before anything else happens. When the connection is back the sales are sent to the server, which
// turns them into ordinary counter orders and never records the same one twice (backend/src/lib/offline.ts).
const CATALOG = () => path.join(app.getPath("userData"), "catalog.json")
const QUEUE = () => path.join(app.getPath("userData"), "offline-sales.json")
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, "utf8")) } catch { return fallback } }
// written to a second file and renamed over the first, so a power cut cannot leave half a file
const writeJson = (file, value) => { const tmp = file + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(value)); fs.renameSync(tmp, file) }
// The queue is the only record of sales whose goods and money have changed hands. Every save keeps the previous file as .bak, and a file that cannot
// be read is moved aside (.damaged) and reported, never treated as "no sales" (see till-queue.js).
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
let online = true
let misses = 0
let syncProblem = ""
let lastCatalog = 0
let asked = false // "switch to the offline till?" is asked once per outage

// requests go out with the admin's own sign-in (the window's cookies), so no password is kept in this app
const api = (pathname, init = {}) => session.defaultSession.fetch(settings.server + pathname, { ...init, headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(20000) })
const tillStatus = () => { const pending = queue().pending.length; return { online, pending, problem: syncProblem || queueProblem } }
const onTill = () => !!win && win.webContents.getURL().includes("till.html")
const tellTill = () => { if (onTill()) win.webContents.send("till:status", tillStatus()) }

async function refreshCatalog() {
  const r = await api("/admin/kc/counter/offline").catch(() => null)
  if (r && r.ok) { writeJson(CATALOG(), await r.json()); lastCatalog = Date.now() }
}
/** Sends the saved sales, oldest first. A sale leaves this computer's list only when the server says it has it. */
let sending = false // one send at a time: the 20-second timer and a sale being rung up used to start two at once, and the server booked the sale twice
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
  if (r.status === 401) { syncProblem = "Sign in on the full till to send them."; return }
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
  if (!settings.server) return
  const ok = await fetch(`${settings.server}/health`, { signal: AbortSignal.timeout(6000) }).then((r) => r.ok, () => false)
  misses = ok ? 0 : misses + 1
  const was = online
  online = ok || misses < 2 // one missed check is not an outage
  if (ok) {
    asked = false
    await sendSales().catch(() => {})
    if (Date.now() - lastCatalog > 5 * 60_000) await refreshCatalog().catch(() => {})
  } else if (!online && was && !asked && settings.mode === "counter" && win && !onTill() && readJson(CATALOG(), null)?.items?.length) {
    // the full till is on screen and the connection has just gone: offer the offline one (a sale in progress is the cashier's to finish or redo)
    asked = true
    const { response } = await dialog.showMessageBox(win, { type: "warning", buttons: ["Switch to the offline till", "Stay here"], defaultId: 0, cancelId: 1, title: "No internet",
      message: "The internet is down.", detail: "The offline till keeps selling and saves each sale on this computer. A sale you were in the middle of has to be scanned again." })
    if (response === 0) win.loadFile("till.html")
  }
  tellTill()
}

const money = (n) => taka(n)
/** The receipt for a sale made offline, as a small page for the receipt printer. It has no barcode: returns use its number. */
function receiptHtml(sale) {
  const c = readJson(CATALOG(), {})
  const store = c.store || { name: "KeenCares" }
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
  </style></head><body><section class="page">
    <div class="h"><div class="n">${e(store.name)}</div><div>${e(store.address || "")}</div>${store.phone ? `<div>${e(store.phone)}</div>` : ""}${tax.on && tax.number ? `<div>${e(tax.name)} no. ${e(tax.number)}</div>` : ""}</div>
    ${row(`Receipt ${e(sale.receipt_no)}`, e(when))}
    <table><tbody>${sale.items.map((i) => `<tr><td>${e(i.title)}<div class="m">${i.quantity} × ${money(i.unit_price)}</div></td><td style="text-align:right">${money(i.unit_price * i.quantity)}</td></tr>`).join("")}</tbody></table>
    ${row("Items", money(t.items))}
    ${t.discount ? row("Discount", "−" + money(t.discount)) : ""}
    ${t.tax ? row(e(tax.name) + (tax.included ? " (included in the prices)" : ""), money(t.tax)) : ""}
    ${row("Total", money(t.payable), "t")}
    ${row("Paid by", { cash: "Cash", bkash: "bKash", card: "Card" }[sale.payment])}
    ${sale.transaction_id ? row("bKash TrxID", e(sale.transaction_id)) : ""}
    ${sale.received != null ? row("Cash received", money(sale.received)) + row("Change", money(Math.max(0, sale.received - t.payable))) : ""}
    <div class="f">Thank you. 100% original products.<br>Keep this receipt for returns: give its number, ${e(sale.receipt_no)}.${store.web ? `<br>${e(store.web)}` : ""}</div>
  </section></body></html>`
}
async function printReceipt(sale) {
  if (process.env.KC_SMOKE || process.env.KC_REHEARSE) return // the self-checks never print
  const url = "data:text/html;charset=utf-8," + encodeURIComponent(receiptHtml(sale))
  if (settings.receiptPrinter) return printSilently(url, settings.receiptPrinter)
  // no receipt printer chosen: show it with the usual print window
  const page = new BrowserWindow({ width: 420, height: 720, autoHideMenuBar: true, webPreferences: { sandbox: true } })
  await page.loadURL(url)
  page.webContents.print({ printBackground: true }, () => page.destroy())
}

/* ---------- the main window ---------- */
function openMain() {
  const counter = settings.mode === "counter"
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 900, minHeight: 600,
    fullscreen: counter && !process.env.KC_SMOKE && !process.env.KC_REHEARSE,
    autoHideMenuBar: counter,
    backgroundColor: "#F4F8F1",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  win.webContents.setWindowOpenHandler(openHandler)
  // stay on the shop's own server; anything else opens in the normal browser
  win.webContents.on("will-navigate", (e, url) => { if (!ours(url) && !url.startsWith("file:")) { e.preventDefault(); shell.openExternal(url) } })
  // the server could not be reached: say so, with Try again and Settings
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMain) => { if (isMain && code !== -3 && !String(url).startsWith("file:")) (settings.mode === "counter" && readJson(CATALOG(), null)?.items?.length ? win.loadFile("till.html") : win.loadFile("offline.html", { query: { server: settings.server } })) })
  win.on("closed", () => { win = null })
  // KC_TILL=1 opens the offline till directly (for developers, and for trying it out while online)
  if (process.env.KC_TILL) win.loadFile("till.html"); else win.loadURL(home())
  if (process.env.KC_SMOKE) smoke()
}

function openSetup() {
  if (setupWin) return setupWin.focus()
  setupWin = new BrowserWindow({ width: 560, height: 760, resizable: false, parent: win || undefined, modal: !!win, autoHideMenuBar: true, backgroundColor: "#007637",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true } })
  setupWin.loadFile("setup.html")
  if (process.env.KC_SMOKE && !settings.server) setupWin.webContents.once("did-finish-load", () => setTimeout(async () => { fs.writeFileSync(process.env.KC_SMOKE, (await setupWin.webContents.capturePage()).toPNG()); app.exit(0) }, 1500))
  setupWin.on("closed", () => { setupWin = null; if (!win && !settings.server) app.quit() })
}

/* ---------- what the two local pages may ask for (never the admin page: see preload.js) ---------- */
const local = (e) => e.senderFrame.url.startsWith("file:")
ipcMain.handle("settings:get", async (e) => {
  if (!local(e)) return null
  const printers = await e.sender.getPrintersAsync().catch(() => [])
  return { settings, printers: printers.map((p) => ({ name: p.name, label: p.displayName || p.name })), version: app.getVersion() }
})
ipcMain.handle("settings:save", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  const server = origin(input?.server)
  if (!server) return { error: "That does not look like an address. Use the one you open the admin with, such as shop.keencares.com" }
  // the address must really be the shop's server, not just any website
  const ok = await fetch(`${server}/health`, { signal: AbortSignal.timeout(8000) }).then((r) => r.ok, () => false)
  if (!ok) return { error: `Could not reach the shop at ${server}. Check the address and the internet connection.` }
  settings = { ...settings, server, mode: input.mode === "owner" ? "owner" : "counter", receiptPrinter: String(input.receiptPrinter || ""), labelPrinter: String(input.labelPrinter || "") }
  write(settings)
  // the counter PC opens the till by itself when the computer starts
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.mode === "counter" })
  const old = win
  openMain()
  old?.destroy()
  setupWin?.close()
  return { ok: true }
})
ipcMain.handle("till:load", (e) => (local(e) ? { catalog: readJson(CATALOG(), null), status: tillStatus() } : null))
ipcMain.handle("till:sell", async (e, input) => {
  if (!local(e)) return { error: "Not allowed" }
  if (!Array.isArray(input?.items) || !input.items.length || !["cash", "bkash", "card"].includes(input.payment)) return { error: "This sale is not complete." }
  const q = queue()
  const d = new Date()
  const sale = {
    offline_id: crypto.randomUUID(),
    // OFF-yymmdd-hhmm-n: n never repeats on this computer; the time keeps a second PC or a reinstalled app from printing the same number
    receipt_no: `OFF-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}-${q.next}`,
    sold_at: d.toISOString(),
    items: input.items.map((i) => ({ variant_id: String(i.variant_id), quantity: Math.max(1, Math.floor(Number(i.quantity))), unit_price: Number(i.unit_price), title: String(i.title || ""), tax_rate: Number(i.tax_rate) || 0 })),
    discount: Math.max(0, Math.floor(Number(input.discount) || 0)), payment: input.payment, transaction_id: input.transaction_id ? String(input.transaction_id).slice(0, 40) : null,
    payable: Number(input.payable), received: input.received == null ? null : Number(input.received),
  }
  // saved first: the sale exists once this line has run, whatever happens to the printer or the power
  try { saveQueue({ ...q, next: q.next + 1, pending: [...q.pending, sale] }) } catch (err) { return { error: `The sale could not be saved on this computer (${err.message}). Do not hand over the goods.` } }
  printReceipt(sale).catch(() => {})
  tellTill()
  if (online) sendSales().then(tellTill, () => {})
  return { receipt_no: sale.receipt_no }
})
ipcMain.handle("till:reprint", (e, receiptNo) => {
  if (!local(e)) return
  const q = queue()
  const sale = q.pending.find((s) => s.receipt_no === receiptNo)
  if (sale) printReceipt(sale).catch(() => {})
})
ipcMain.handle("till:online", (e) => { if (local(e)) win?.loadURL(home()) })
ipcMain.handle("app:retry", (e) => { if (local(e)) win?.loadURL(home()) })
ipcMain.handle("app:settings", (e) => { if (local(e)) openSetup() })

/* ---------- menu ---------- */
function menu() {
  const item = (label, accelerator, click) => ({ label, accelerator, click })
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
    { label: "KeenCares", submenu: [
      item("Counter sale", "CmdOrCtrl+1", () => win?.loadURL(`${settings.server}/app/counter`)),
      item("Dashboard", "CmdOrCtrl+2", () => win?.loadURL(`${settings.server}/app/dashboard`)),
      item("Offline till", "CmdOrCtrl+3", () => win?.loadFile("till.html")),
      { type: "separator" },
      item("Settings…", "CmdOrCtrl+,", openSetup),
      item("Reload", "CmdOrCtrl+R", () => win?.webContents.reload()),
      // not F11: the till keeps that key free for the browser, and here it would fight the admin's own keys
      item("Full screen", process.platform === "darwin" ? "Ctrl+Cmd+F" : "Alt+Enter", () => win?.setFullScreen(!win.isFullScreen())),
      { type: "separator" },
      { role: "quit" },
    ] },
    { role: "editMenu" },
  ]))
}

/* ---------- start ---------- */
if (!app.requestSingleInstanceLock()) app.quit()
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })

app.whenReady().then(() => {
  settings = read()
  menu()
  const ses = session.defaultSession
  // A serial barcode scanner, with no chooser: the saved port if it is plugged in, otherwise the first one.
  // The admin's own code (admin/lib/scanner.ts) then reconnects by itself on every start.
  ses.on("select-serial-port", (event, ports, _wc, done) => {
    event.preventDefault()
    const pick = ports.find((p) => p.portName === settings.scannerPort) || ports[0]
    if (pick && pick.portName !== settings.scannerPort) { settings = { ...settings, scannerPort: pick.portName }; write(settings) }
    done(pick ? pick.portId : "")
  })
  // only the shop's own pages may touch a device, and only a serial one
  ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => permission !== "serial" || requestingOrigin === settings.server)
  ses.setDevicePermissionHandler((d) => d.deviceType === "serial" && d.origin === settings.server)
  // the admin needs nothing else from the computer: no camera, microphone, location or notifications
  ses.setPermissionRequestHandler((_wc, _permission, allow) => allow(false))

  // a developer's blackout rehearsal drives the app itself (see rehearse.js); nothing below runs then
  if (process.env.KC_REHEARSE) {
    asked = true // no "switch to the offline till?" window: the rehearsal reloads instead
    return require("./rehearse")(app, {
      use: (next) => { settings = { ...settings, ...next } },
      open: openMain, reload: () => win.loadURL(home()), url: () => win.webContents.getURL(), run: (js) => win.webContents.executeJavaScript(js),
      tick, refreshCatalog, catalog: () => readJson(CATALOG(), null), queue, status: tillStatus,
    })
  }
  if (settings.server) openMain(); else openSetup()
  setInterval(() => tick().catch(() => {}), 20_000)
  setTimeout(() => tick().catch(() => {}), 4000)
  app.on("activate", () => { if (!win && !setupWin) (settings.server ? openMain : openSetup)() })
})
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit() })
// closing the app does not lose sales (they are in a file), but say so when some are still waiting
app.on("before-quit", (e) => {
  const n = settings.server && !process.env.KC_SMOKE && !process.env.KC_REHEARSE ? queue().pending.length : 0
  if (!n || app.kcQuitting) return
  e.preventDefault()
  dialog.showMessageBox({ type: "warning", buttons: ["Quit", "Keep it open"], defaultId: 1, cancelId: 1, title: "Sales not sent yet",
    message: `${n} sale${n === 1 ? " is" : "s are"} still waiting to be sent to the shop.`, detail: "They are saved on this computer and will be sent the next time the app is open with internet." })
    .then(({ response }) => { if (response === 0) { app.kcQuitting = true; app.quit() } })
})

/* ---------- a self-check for developers: KC_SMOKE=out.png electron . ---------- */
// Opens the window, waits for the admin to draw, saves a picture and what it found, then quits.
function smoke() {
  const done = async (note) => {
    const png = await win.webContents.capturePage()
    fs.writeFileSync(process.env.KC_SMOKE, png.toPNG())
    const text = await win.webContents.executeJavaScript("document.body.innerText.slice(0, 160)").catch(() => "")
    const printers = await win.webContents.getPrintersAsync().catch(() => [])
    console.log(JSON.stringify({ note, url: win.webContents.getURL(), text, printers: printers.map((p) => p.name) }))
    app.exit(0)
  }
  // with KC_TILL the check also rings up one sale on the offline till: search, add twice, discount, cash, confirm
  const sale = `(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); const $ = (id) => document.getElementById(id); await w(800)
    $("scan").value = "avocado"; look("avocado"); await w(200); add(found[0]); add(catalog.items.find((i) => i.variant_id === lines[0].variant_id)); go(1)
    $("discount").value = "15"; $("received").value = "1000"; draw(); await confirm(); await w(600); return $("doneLine").textContent + " | " + $("giveValue").textContent })()`
  win.webContents.once("did-finish-load", () => setTimeout(async () => {
    const note = process.env.KC_TILL ? await win.webContents.executeJavaScript(sale).catch((e) => "sale failed: " + e.message) : "loaded"
    if (process.env.KC_TILL) { await tick().catch(() => {}); console.log(JSON.stringify({ queue: queue(), status: tillStatus() })) }
    done(note)
  }, process.env.KC_TILL ? 1500 : 6000))
  setTimeout(() => done("timeout"), 30000)
}
