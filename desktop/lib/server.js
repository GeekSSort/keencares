// The connection to the shop's server. This computer is registered once by a staff login (setup); from then on it
// keeps its own key (encrypted in the store) and swaps it for a two-hour staff token whenever it needs one
// (backend/src/lib/devices.ts). No password is kept on the computer.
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

  const server = () => store.get("server", "")
  const device = () => store.get("device", null) // { id, secret, name }

  const call = (path, init = {}) => fetch(server() + path, { ...init, signal: init.signal || AbortSignal.timeout(TIMEOUT) })

  async function renew() {
    const d = device()
    if (!server() || !d) throw Object.assign(new Error("This computer is not set up."), { code: "unknown" })
    const r = await call("/kc/device/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: d.id, secret: d.secret, version }) })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) {
      if (body?.type === "device_refused") { refusal = { code: body.code, message: body.message }; token = null }
      throw Object.assign(new Error(body?.message || `The shop's server said ${r.status}.`), { code: body?.code, status: r.status })
    }
    refusal = null
    token = { value: body.token, until: Date.now() + body.expires_in * 1000, user: body.user, device: body.device }
    store.set("signedInAs", body.user)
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
    return { ok: true, user: token.user }
  }

  /** Signs the back office (the admin on the server, in this app's window) in as this computer's login. */
  async function signInSession(sessionFetch) {
    const t = await currentToken()
    const r = await sessionFetch(server() + "/auth/session", { method: "POST", headers: { authorization: `Bearer ${t.value}` } })
    return r.ok
  }

  return {
    server, device, authed, register, signInSession, currentToken,
    refusal: () => refusal,
    user: () => token?.user || store.get("signedInAs", null),
    forget: () => { store.set("device", null); store.set("signedInAs", null); token = null },
  }
}

module.exports = { createServer, origin, connectProblem }
