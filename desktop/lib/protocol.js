// kc://app/ is the till inside this app: its files come from dist-till (built from the admin's own till code by
// till/vite.config.mjs), and its calls to the shop (/admin/..., /auth/...) are answered here. Step 1 sends them
// on to the server as this computer's login; step 2 answers the till's from the database when offline.
const fs = require("node:fs")
const path = require("node:path")

const SCHEME = "kc"
const PRIVILEGES = { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true }
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ttf": "font/ttf", ".woff2": "font/woff2", ".json": "application/json", ".ico": "image/x-icon", ".mp3": "audio/mpeg" }
// the shop's addresses the till may reach; everything else under kc://app/ is a file of the app
const SHOP = /^\/(admin|auth|static)\//

/** Pure: the file under `root` for a kc://app/ path, or null when it would step outside `root`. */
function fileFor(root, pathname) {
  let p
  try { p = decodeURIComponent(pathname) } catch { return null }
  if (p.includes("\0")) return null
  const full = path.resolve(root, "." + path.posix.normalize("/" + p))
  return full === root || full.startsWith(root + path.sep) ? full : null
}

function handler({ root, forward, offline }) {
  return async (request) => {
    const url = new URL(request.url)
    if (url.host !== "app") return new Response("Not found", { status: 404 })
    if (SHOP.test(url.pathname)) {
      // what the till asks the shop: the database first when the engine can answer it (step 2), else the server
      const local = offline ? await offline(request, url) : null
      if (local) return local
      return forward(request, url)
    }
    let file = fileFor(root, url.pathname === "/" ? "/index.html" : url.pathname)
    if (!file) return new Response("Not found", { status: 404 })
    // the till is one page: an address that is not a file shows it
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html")
    const body = await fs.promises.readFile(file).catch(() => null)
    if (!body) return new Response("The till's files are missing. Reinstall the app.", { status: 500 })
    return new Response(body, { headers: { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-cache" } })
  }
}

/** Sends a request the till made to the shop's server, as this computer's login. */
function forwarder(server) {
  return async (request, url) => {
    const headers = new Headers()
    for (const [k, v] of request.headers) if (/^(content-type|accept|idempotency-key|x-kc-[a-z-]+)$/i.test(k)) headers.set(k, v)
    const init = { method: request.method, headers }
    if (!["GET", "HEAD"].includes(request.method)) { init.body = await request.arrayBuffer() }
    try {
      const r = url.pathname.startsWith("/static/")
        ? await fetch(server.server() + url.pathname + url.search) // pictures are public
        : await server.authed(url.pathname + url.search, init)
      // the till reads the body; hop-by-hop and cookie headers stay behind
      const out = new Headers()
      for (const [k, v] of r.headers) if (/^(content-type|content-disposition|cache-control|etag)$/i.test(k)) out.set(k, v)
      return new Response(r.body, { status: r.status, headers: out })
    } catch (e) {
      const refused = server.refusal()
      // plain words for staff, never a network code such as net::ERR_INTERNET_DISCONNECTED
      const message = refused?.message || "No internet: the shop cannot be reached. Open the offline till to keep selling."
      return new Response(JSON.stringify({ type: refused ? "device_refused" : "offline", message }), { status: refused ? 401 : 503, headers: { "content-type": "application/json" } })
    }
  }
}

module.exports = { SCHEME, PRIVILEGES, handler, forwarder, fileFor }
