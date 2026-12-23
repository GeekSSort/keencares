// The desktop app's step-1 parts, without Electron: node --test test/
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { fileFor } = require("../lib/protocol")
const { placeOnScreen } = require("../lib/window-state")
const { origin, connectProblem, createServer } = require("../lib/server")
const { openStore, StoreProblem } = require("../lib/store")

test("the till's files never step outside their folder", () => {
  const root = path.resolve("/app/dist-till")
  assert.equal(fileFor(root, "/index.html"), path.join(root, "index.html"))
  assert.equal(fileFor(root, "/assets/a.js"), path.join(root, "assets", "a.js"))
  assert.equal(fileFor(root, "/../main.js"), path.join(root, "main.js")) // normalised inside, never above
  assert.equal(fileFor(root, "/%2e%2e/%2e%2e/etc/passwd"), path.join(root, "etc", "passwd"))
  assert.equal(fileFor(root, "/a%00b"), null)
  assert.equal(fileFor(root, "/%E0%A4%A"), null)
})

test("the window is put back on a screen that exists", () => {
  const screens = [{ x: 0, y: 0, width: 1920, height: 1040 }]
  assert.deepEqual(placeOnScreen({ x: 100, y: 50, width: 1200, height: 800 }, screens), { x: 100, y: 50, width: 1200, height: 800 })
  // it was on a second monitor that is gone: centred on the one left
  assert.deepEqual(placeOnScreen({ x: 2500, y: 100, width: 1200, height: 800 }, screens), { x: 360, y: 120, width: 1200, height: 800 })
  // half off the edge: pulled in
  assert.deepEqual(placeOnScreen({ x: 1500, y: 600, width: 1200, height: 800 }, screens), { x: 720, y: 240, width: 1200, height: 800 })
  assert.equal(placeOnScreen(null, screens), null)
  assert.equal(placeOnScreen({ x: 1, y: 1, width: NaN, height: 1 }, screens), null)
})

test("the shop's address", () => {
  assert.equal(origin("api.keencares.com"), "https://api.keencares.com")
  assert.equal(origin("https://api.keencares.com/app/counter"), "https://api.keencares.com")
  assert.equal(origin("http://localhost:9000/"), "http://localhost:9000")
  assert.equal(origin("http://192.168.0.10:9000"), "http://192.168.0.10:9000")
  assert.equal(origin("localhost:9000"), "http://localhost:9000") // a server in the shop has no certificate
  assert.equal(origin("192.168.0.10:9000"), "http://192.168.0.10:9000")
  assert.equal(origin("https://192.168.0.10"), "https://192.168.0.10") // unless https is typed
  assert.equal(origin("http://evil.example"), null) // plain http only on this machine or the shop's own network
  assert.equal(origin(""), null)
  assert.equal(origin("ftp://x"), null)
  assert.match(connectProblem(new Error("net::ERR_NAME_NOT_RESOLVED")), /could not be found/)
  assert.match(connectProblem(new Error("The operation was aborted due to timeout")), /did not answer in time/)
})

const fakeSafeStorage = (available = true) => ({
  isEncryptionAvailable: () => available,
  getSelectedStorageBackend: () => "keychain",
  encryptString: (s) => Buffer.from("enc:" + s),
  decryptString: (b) => b.toString().slice(4),
})
const Database = require("better-sqlite3-multiple-ciphers")
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "kc-store-"))

test("the store is encrypted and keeps what is saved", () => {
  const dir = tmp()
  const s = openStore(dir, fakeSafeStorage(), Database)
  s.set("server", "https://api.keencares.com")
  s.set("device", { id: "dev_1", secret: "x".repeat(43) })
  s.close()
  assert.equal(fs.readFileSync(path.join(dir, "till.db")).subarray(0, 15).toString("latin1").startsWith("SQLite format"), false)
  const again = openStore(dir, fakeSafeStorage(), Database)
  assert.equal(again.get("server"), "https://api.keencares.com")
  assert.deepEqual(again.get("device"), { id: "dev_1", secret: "x".repeat(43) })
  again.set("device", null)
  assert.equal(again.get("device"), null)
  again.close()
  // without its key the file cannot be opened
  const raw = new Database(path.join(dir, "till.db"))
  assert.throws(() => raw.prepare("select count(*) from sqlite_master").get())
  raw.close()
})

test("the store refuses to run unprotected", () => {
  assert.throws(() => openStore(tmp(), fakeSafeStorage(false), Database), StoreProblem)
  const dir = tmp()
  openStore(dir, fakeSafeStorage(), Database).close()
  fs.unlinkSync(path.join(dir, "till.key"))
  assert.throws(() => openStore(dir, fakeSafeStorage(), Database), /key is missing/)
})

test("a token is asked for once and renewed when the server says 401", async () => {
  const dir = tmp()
  const store = openStore(dir, fakeSafeStorage(), Database)
  store.set("server", "https://shop.test")
  store.set("device", { id: "dev_1", secret: "s".repeat(43) })
  const calls = []
  let tokens = 0
  const fetch = async (url, init = {}) => {
    calls.push(`${init.method || "GET"} ${new URL(url).pathname}`)
    if (url.endsWith("/kc/device/token")) { tokens++; return new Response(JSON.stringify({ token: "t" + tokens, expires_in: 7200, user: { email: "c@x", role: "cashier" } }), { status: 200 }) }
    // the first call with token 1 is refused, as if it had run out
    if (new Headers(init.headers).get("authorization") === "Bearer t1") return new Response("{}", { status: 401 })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  }
  const server = createServer({ store, fetch, version: "1.0.0" })
  const [a, b] = await Promise.all([server.authed("/admin/kc/counter/items"), server.authed("/admin/kc/counter/items")])
  assert.equal(a.status, 200)
  assert.equal(b.status, 200)
  assert.equal(calls.filter((c) => c === "POST /kc/device/token").length, 2) // once at first, once after the 401 (shared by both)
  store.close()
})

test("a switched-off computer is told so and not retried", async () => {
  const store = openStore(tmp(), fakeSafeStorage(), Database)
  store.set("server", "https://shop.test")
  store.set("device", { id: "dev_1", secret: "s".repeat(43) })
  const fetch = async () => new Response(JSON.stringify({ type: "device_refused", code: "revoked", message: "The owner switched this computer off." }), { status: 401 })
  const server = createServer({ store, fetch, version: "1.0.0" })
  await assert.rejects(server.authed("/admin/kc/counter/items"), /switched this computer off/)
  assert.equal(server.refusal().code, "revoked")
  store.close()
})

test("with staff PINs: a person unlocks, the shift ticket renews their token, and a refused ticket locks", async () => {
  const store = openStore(tmp(), fakeSafeStorage(), Database)
  store.set("server", "https://shop.test")
  store.set("device", { id: "dev_1", secret: "s".repeat(43) })
  const sent = []
  let ticketGood = true
  const fetch = async (url, init = {}) => {
    const path = new URL(url).pathname
    const body = init.body ? JSON.parse(init.body) : {}
    sent.push({ path, body })
    if (path === "/kc/device/staff") return new Response(JSON.stringify({ people: [{ id: "u1", name: "Rina", role: "cashier" }] }), { status: 200 })
    if (path === "/kc/device/token") {
      if (body.pin === "2580" || (body.ticket && ticketGood)) return new Response(JSON.stringify({ token: "p", expires_in: 1, ticket: "tk2", user: { id: "u1", name: "Rina", role: "cashier" } }), { status: 200 })
      if (body.pin) return new Response(JSON.stringify({ type: "pin_refused", code: "wrong_pin", message: "Wrong PIN. 4 tries left.", left: 4 }), { status: 401 })
      if (body.ticket) return new Response(JSON.stringify({ type: "pin_refused", code: "expired", message: "Type your PIN again." }), { status: 401 })
      return new Response(JSON.stringify({ token: "d", expires_in: 7200, user: { id: "u0", email: "owner@x" } }), { status: 200 })
    }
    return new Response("{}", { status: 200 })
  }
  const server = createServer({ store, fetch, version: "1.0.0" })
  let lockedFor = null
  server.onLocked((why) => { lockedFor = why })

  assert.equal(server.pinsOn(), false)
  await server.people()
  assert.equal(server.pinsOn(), true)
  assert.equal(server.locked(), true)

  const wrong = await server.unlock("u1", "1111")
  assert.equal(wrong.code, "wrong_pin")
  assert.equal(wrong.left, 4)
  assert.equal(server.locked(), true)

  assert.equal((await server.unlock("u1", "2580")).ok, true)
  assert.equal(server.locked(), false)
  assert.equal(server.user().name, "Rina")

  // the token runs out at once (expires_in 1): the next call renews it with the ticket, never the PIN
  await server.authed("/admin/kc/counter/items")
  const renewal = sent.filter((s) => s.path === "/kc/device/token").at(-1).body
  assert.equal(renewal.user_id, "u1")
  assert.equal(renewal.ticket, "tk2")
  assert.equal(renewal.pin, undefined)

  // the shift is over: locked, and the work goes on as the computer's own login
  ticketGood = false
  await assert.rejects(server.authed("/admin/kc/counter/items"))
  assert.equal(lockedFor, "expired")
  assert.equal(server.locked(), true)
  await server.authed("/admin/kc/counter/items")
  assert.equal(sent.filter((s) => s.path === "/kc/device/token").at(-1).body.user_id, undefined)

  server.lock()
  assert.equal(server.person(), null)
  store.close()
})
