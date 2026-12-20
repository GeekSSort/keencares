// The till's own database on this computer: SQLite, encrypted (SQLCipher), its key kept by the computer's
// password store (Electron's safeStorage: Keychain on a Mac, DPAPI on Windows). Taken from SortPi's desktop.
// A copied database file is unreadable without this computer's login; the app refuses to run unprotected.
const fs = require("node:fs")
const path = require("node:path")
const crypto = require("node:crypto")

// each step runs once, in order; a new table is a new line at the end (never edit an old one)
const STEPS = [
  `create table settings (key text primary key, value text not null)`,
]

class StoreProblem extends Error {}

/** Opens (or makes) the database in `dir`. `safeStorage` is Electron's; `Database` is better-sqlite3-multiple-ciphers. */
function openStore(dir, safeStorage, Database) {
  if (!safeStorage.isEncryptionAvailable()) throw new StoreProblem("This computer's password store is not available, so the till's data cannot be protected.")
  // Linux without a keyring falls back to a fixed key: that is no protection at all
  if (typeof safeStorage.getSelectedStorageBackend === "function" && safeStorage.getSelectedStorageBackend() === "basic_text") throw new StoreProblem("This computer has no password store (keyring), so the till's data cannot be protected.")
  fs.mkdirSync(dir, { recursive: true })
  const keyFile = path.join(dir, "till.key")
  const dbFile = path.join(dir, "till.db")
  let key
  if (fs.existsSync(keyFile)) key = safeStorage.decryptString(fs.readFileSync(keyFile))
  else {
    if (fs.existsSync(dbFile)) throw new StoreProblem("The till's database is here but its key is missing.")
    key = crypto.randomBytes(32).toString("hex")
    const tmp = keyFile + ".new"
    fs.writeFileSync(tmp, safeStorage.encryptString(key), { mode: 0o600 })
    fs.renameSync(tmp, keyFile)
  }
  if (!/^[0-9a-f]{64}$/.test(key)) throw new StoreProblem("The till's database key is damaged.")
  const db = new Database(dbFile)
  db.pragma(`cipher='sqlcipher'`)
  db.pragma(`key="x'${key}'"`)
  db.pragma("journal_mode = WAL")
  db.pragma("synchronous = FULL") // a sale written is a sale kept, even through a power cut
  db.pragma("foreign_keys = ON")
  db.prepare("select count(*) from sqlite_master").get() // a wrong key fails here, not later
  db.exec("create table if not exists meta (key text primary key, value text not null)")
  const done = Number(db.prepare("select value from meta where key = 'schema'").get()?.value || 0)
  db.transaction(() => {
    for (let i = done; i < STEPS.length; i++) db.exec(STEPS[i])
    db.prepare("insert into meta (key, value) values ('schema', ?) on conflict(key) do update set value = excluded.value").run(String(STEPS.length))
  })()

  const get = (k, fallback = null) => {
    const row = db.prepare("select value from settings where key = ?").get(k)
    if (!row) return fallback
    try { return JSON.parse(row.value) } catch { return fallback }
  }
  const set = (k, v) => {
    if (v === undefined || v === null) db.prepare("delete from settings where key = ?").run(k)
    else db.prepare("insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value").run(k, JSON.stringify(v))
  }
  return { db, get, set, file: dbFile, close: () => db.close() }
}

module.exports = { openStore, StoreProblem, STEPS }
