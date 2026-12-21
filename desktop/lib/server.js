// The connection to the shop's server. This computer is registered once by a staff login (setup); from then on it
// keeps its own key (encrypted in the store) and swaps it for a two-hour staff token whenever it needs one
// (backend/src/lib/devices.ts). No password is kept on the computer.
// When staff have PINs (backend/src/lib/staff-pin.ts) the app starts locked: a person taps their name and types
// their PIN, and the token is for THAT person, renewed through the shift with the ticket the PIN gave. Lock forgets
// the person (kept in memory only, so a restart is locked too); background work then runs as the computer's login.
const SOON = 10 * 60_000 // a token is renewed when it has less than this left
const TIMEOUT = 30_000
const UPLOAD_TIMEOUT = 10 * 60_000

/** "keencares.com", "http://192.168.0.10:9000/" -> a clean origin, or null when it is not an address. */
function origin(text) {
  const raw = String(text || "").trim()
  if (!raw) return null
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw)) return null // ftp://, file://...
  const nearby = (host) => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(host)
  try {
    let u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    if (u.protocol !== "http:" && u.protocol !== "https:") return null
    // typed with no http(s):// for a computer in the shop itself: that server has no certificate, so plain http
    if (!/^https?:\/\//i.test(raw) && nearby(u.hostname)) u = new URL(`http://${raw}`)
    // plain http only for a computer on this machine or the shop's own network
    if (u.protocol === "http:" && !nearby(u.hostname)) return null
    return u.origin
  } catch { return null }
}

/** Plain words for a failed request (SortPi's connect-errors). */
function connectProblem(err) {
  const m = String(err?.message || err || "")
  if (/abort|timeout/i.test(m)) return "The shop's server did not answer in time."
  if (/ERR_INTERNET_DISCONNECTED|ENETUNREACH|ERR_NETWORK_CHANGED/i.test(m)) return "This computer is not connected to the internet."
  if (/ERR_NAME_NOT_RESOLVED|ENOTFOUND|EAI_AGAIN/i.test(m)) return "That address could not be found. Check it, or the internet connection."
  if (/CERT|SSL|certificate/i.test(m)) return "The shop's server has a security certificate problem."
  if (/ECONNREFUSED|ERR_CONNECTION_REFUSED/i.test(m)) return "The shop's server refused the connection. It may be restarting."
  return "The shop's server could not be reached."
}

function createServer({ store, fetch, version }) {
  let token = null // { value, until }
  let refusal = null // { code, message } while the server refuses this computer
  let renewing = null
  let person = null // { user, ticket } while someone is signed in with their PIN
  let onLocked = null // told when the shift ticket runs out (main.js shows the lock screen)

  const server = () => store.get("server", "")
  const device = () => store.get("device", null) // { id, secret, name }

  const call = (path, init = {}) => fetch(server() + path, { ...init, signal: init.signal || AbortSignal.timeout(TIMEOUT) })

  async function renew() {
    const d = device()
    if (!server() || !d) throw Object.assign(new Error("This computer is not set up."), { code: "unknown" })
    const who = person ? { user_id: person.user.id, ticket: person.ticket } : {}
    const r = await call("/kc/device/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id, secret: d.secret, version, ...who }) })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) {
      if (body?.type === "device_refused") { refusal = { code: body.code, message: body.message }; token = null }
      // the shift is over (or the person's PIN was removed): lock, and let background work go on as the computer
      if (body?.type === "pin_refused" && person) { person = null; token = null; onLocked?.("expired") }
      throw Object.assign(new Error(body?.message || `The shop's server said ${r.status}.`), { code: body?.code, status: r.status })
    }
    refusal = null
    if (person && body.ticket) person.ticket = body.ticket
    token = { value: body.token, until: Date.now() + body.expires_in * 1000, user: body.user, device: body.device }
    if (!person) store.set("signedInAs", body.user)
    return token
  }
  /** A valid staff token, renewed when needed (one renewal at a time). */
  async function currentToken() {
    if (token && token.until - Date.now() > SOON) return token
    renewing = renewing || renew().finally(() => { renewing = null })
    return renewing
  }

  /** A request to the server as this computer's login. Retries once with a fresh token when the server says 401. */
  async function authed(path, init = {}, retried = false) {
    const t = await currentToken()
    const headers = new Headers(init.headers || {})
    headers.set("authorization", `Bearer ${t.value}`)
    headers.delete("cookie")
    const upload = /multipart\/form-data/i.test(headers.get("content-type") || "")
    const r = await call(path, { ...init, headers, signal: AbortSignal.timeout(upload ? UPLOAD_TIMEOUT : TIMEOUT) })
    if (r.status === 401 && !retried) {
      const body = await r.clone().json().catch(() => ({}))
      if (body?.type === "device_refused") { refusal = { code: body.code, message: body.message }; token = null; return r }
      token = null
      return authed(path, init, true)
    }
    return r
  }

  /** Setup: check the address is a KeenCares server, sign in with a staff login, register this computer. */
  async function register({ address, email, password, name }) {
    const at = origin(address)
    if (!at) return { error: "That does not look like the shop's address. Use the one you open the admin with, such as api.keencares.com." }
    const get = (p, init = {}) => fetch(at + p, { ...init, signal: AbortSignal.timeout(TIMEOUT) })
    const health = await get("/health").then((r) => r.ok, (e) => e)
    if (health !== true) return { error: health === false ? `The address ${at} answered, but it is not the shop's server.` : connectProblem(health) }
    const signIn = await get("/auth/user/emailpass", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: String(email || "").trim(), password: String(password || "") }) }).catch((e) => e)
    if (signIn instanceof Error) return { error: connectProblem(signIn) }
    const s = await signIn.json().catch(() => ({}))
    if (signIn.status === 429) return { error: "Too many tries. Wait a few minutes and try again." }
    if (!signIn.ok || !s.token) return { error: "The e-mail or password is wrong." }
    const reg = await get("/admin/kc/devices", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${s.token}` }, body: JSON.stringify({ name, version }) }).catch((e) => e)
    if (reg instanceof Error) return { error: connectProblem(reg) }
    const d = await reg.json().catch(() => ({}))
    if (!reg.ok || !d.id || !d.secret) return { error: d.message || `The shop's server could not register this computer (${reg.status}).` }
    store.set("server", at)
    store.set("device", { id: d.id, secret: d.secret, name: String(name || "") })
    token = null
    refusal = null
    try { await currentToken() } catch (e) { return { error: e.message } }
    await people().catch(() => null)
    return { ok: true, user: token.user }
  }

  /** Who can sign in here with a PIN (names and roles only; kept for the lock screen when the internet is down). */
  async function people() {
    const d = device()
    if (!server() || !d) return []
    const r = await call("/kc/device/staff", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id, secret: d.secret, version }) })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) {
      if (body?.type === "device_refused") refusal = { code: body.code, message: body.message }
      throw Object.assign(new Error(body?.message || `The shop's server said ${r.status}.`), { code: body?.code, status: r.status })
    }
    const list = Array.isArray(body.people) ? body.people.map((p) => ({ id: String(p.id), name: String(p.name || ""), role: p.role === "cashier" ? "cashier" : "owner", color: /^#[0-9a-f]{6}$/i.test(p.color || "") ? p.color : "" })) : []
    store.set("people", list)
    return list
  }

  /** A person's PIN at the lock screen: { ok, user } or { error, code, left }. */
  async function unlock(userId, pin) {
    const d = device()
    if (!server() || !d) return { error: "This computer is not set up." }
    const r = await call("/kc/device/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id, secret: d.secret, version, user_id: String(userId), pin: String(pin) }) }).catch((e) => e)
    if (r instanceof Error) return { error: connectProblem(r), code: "offline" }
    const body = await r.json().catch(() => ({}))
    if (!r.ok) {
      if (body?.type === "device_refused") refusal = { code: body.code, message: body.message }
      return { error: body?.message || `The shop's server said ${r.status}.`, code: body?.code || null, left: body?.left ?? null }
    }
    refusal = null
    person = { user: body.user, ticket: body.ticket }
    token = { value: body.token, until: Date.now() + body.expires_in * 1000, user: body.user, device: body.device }
    return { ok: true, user: body.user }
  }

  /** "Set my PIN" at the lock screen: the person proves who they are with their e-mail and password. */
  async function setOwnPin({ email, password, pin }) {
    const d = device()
    if (!server() || !d) return { error: "This computer is not set up." }
    const r = await call("/kc/device/pin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id, secret: d.secret, version, email: String(email || "").trim(), password: String(password || ""), pin: String(pin || "") }) }).catch((e) => e)
    if (r instanceof Error) return { error: connectProblem(r) }
    const body = await r.json().catch(() => ({}))
    if (r.status === 429) return { error: "Too many tries. Wait a few minutes and try again." }
    if (!r.ok || !body.user_id) return { error: body?.message || `The shop's server said ${r.status}.` }
    await people().catch(() => null)
    return unlock(body.user_id, pin)
  }

  /** Signs the back office (the admin on the server, in this app's window) in as this computer's login. */
  async function signInSession(sessionFetch) {
    const t = await currentToken()
    const r = await sessionFetch(server() + "/auth/session", { method: "POST", headers: { authorization: `Bearer ${t.value}` } })
    return r.ok
  }

  /** Staff have PINs here, so the app starts locked and locks itself. */
  const pinsOn = () => !!device() && (store.get("people", []) || []).length > 0

  return {
    server, device, authed, register, signInSession, currentToken, people, unlock, setOwnPin, pinsOn,
    refusal: () => refusal,
    /** Nobody has typed a PIN yet (only when staff have PINs). */
    locked: () => pinsOn() && !person,
    person: () => person?.user || null,
    lock: () => { person = null; token = null },
    onLocked: (fn) => { onLocked = fn },
    user: () => person?.user || token?.user || store.get("signedInAs", null),
    forget: () => { store.set("device", null); store.set("signedInAs", null); store.set("people", []); person = null; token = null },
  }
}

module.exports = { createServer, origin, connectProblem }
