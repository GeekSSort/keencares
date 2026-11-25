// run: node --experimental-strip-types src/lib/util/page-cache.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { HARMLESS_COOKIES, isPersonalCookie, PERSONAL_COOKIES, PERSONAL_COOKIE_PREFIXES, PRIVATE_PAGES, PUBLIC_CACHE_CONTROL, PUBLIC_EXACT, PUBLIC_PREFIXES, pageCacheControl } from "./page-cache.ts"

const ask = (pathname: string, over: Partial<Parameters<typeof pageCacheControl>[0]> = {}) =>
  pageCacheControl({ method: "GET", pathname, search: "", cookieNames: [], authorization: false, fetchDest: null, ...over })

// a visitor with nothing personal gets a public page on every public address
for (const p of ["/", "/store", "/blog", "/delivery", "/products/some-product", "/categories", "/categories/supplements", "/categories/supplements/vitamins", "/collections/nature-s-bounty", "/blog/a-post", "/winter", "/delivery/", "/blog/"]) {
  assert.equal(ask(p), PUBLIC_CACHE_CONTROL, `${p} should be cacheable`)
}
assert.equal(ask("/", { method: "HEAD" }), PUBLIC_CACHE_CONTROL, "HEAD is allowed")

// ... and never anything about one person, or a request that is not a plain page view
for (const p of ["/cart", "/checkout", "/account", "/account/orders", "/order/ord_1/confirmed", "/confirm/abc", "/track", "/mcp", "/md", "/search", "/unknown-page", "/products/", "/products", "/bd/products/x"]) {
  assert.equal(ask(p), null, `${p} must not be cacheable`)
}
assert.equal(ask("/store", { search: "?q=vitamin" }), null, "a search is not shared")
assert.equal(ask("/store", { search: "?sortBy=price_asc" }), null, "a sorted list is not shared")
assert.equal(ask("/", { search: "?_rsc=abc" }), null, "Next's own data requests are not shared")
assert.equal(ask("/store", { fetchDest: "empty" }), null, "a data fetch (a tap on a link, a prefetch) is not shared, even when the proxy sees no query string")
assert.equal(ask("/store", { fetchDest: "iframe" }), null, "only a page opened as a document is shared")
assert.equal(ask("/store", { fetchDest: "document" }), PUBLIC_CACHE_CONTROL, "a browser opening the page is shared")
assert.equal(ask("/store", { fetchDest: null }), PUBLIC_CACHE_CONTROL, "no Sec-Fetch-Dest (a crawler, curl, an old browser) is a plain page view")
assert.equal(ask("/", { search: "?utm_source=fb" }), null, "tracking links are not shared (each would be a copy of its own)")
assert.equal(ask("/", { method: "POST" }), null, "a POST (a server action) is never cached")
assert.equal(ask("/", { authorization: true }), null, "a request with Authorization is never cached")

// every personal cookie turns it off, alone and among harmless ones
for (const c of [...PERSONAL_COOKIES, "_kc_order_order_01ABC"]) {
  assert.equal(ask("/", { cookieNames: [c] }), null, `${c} must stop caching`)
  assert.equal(ask("/", { cookieNames: ["_ga", "kc_attr", c, "_fbp"] }), null, `${c} must stop caching among harmless cookies`)
}
// harmless cookies (analytics, the old cache id, the ad-attribution cookie) do not
assert.equal(ask("/", { cookieNames: ["_ga", "_fbp", "_medusa_cache_id", "kc_attr", "cf_clearance", "__cf_bm"] }), PUBLIC_CACHE_CONTROL, "harmless cookies do not stop caching")
assert.ok(!isPersonalCookie("_medusa_cache_id") && !isPersonalCookie("kc_attr"))

// every page folder of the app has been decided: public, or private (so a new page cannot slip into the cache by default, or out of it by accident)
const app = new URL("../../app/[countryCode]/(main)/", import.meta.url)
const publicRoots = new Set([...PUBLIC_EXACT, ...PUBLIC_PREFIXES].map((p) => p.split("/")[1]).filter(Boolean))
for (const name of readdirSync(app)) {
  if (!statSync(new URL(name, app)).isDirectory() || name === "[...rest]") continue
  const isPrivate = PRIVATE_PAGES.includes(name)
  const isPublic = publicRoots.has(name)
  assert.ok(isPrivate !== isPublic, `the page folder "${name}" must be listed in exactly one of PUBLIC_EXACT / PUBLIC_PREFIXES or PRIVATE_PAGES in page-cache.ts (public: ${isPublic}, private: ${isPrivate})`)
}
assert.ok(PRIVATE_PAGES.includes("checkout"), "checkout lives in the other route group and stays private")

// every cookie the shop sets from the server is either personal or known to be harmless
const known = (name: string) => PERSONAL_COOKIES.includes(name) || PERSONAL_COOKIE_PREFIXES.some((p) => name.startsWith(p)) || HARMLESS_COOKIES.includes(name) || name === "_medusa_locale"
const src = new URL("../../", import.meta.url)
const files: string[] = []
const walk = (dir: URL) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const u = new URL(e.name + (e.isDirectory() ? "/" : ""), dir); if (e.isDirectory()) walk(u); else if (/\.(ts|tsx)$/.test(e.name)) files.push(u.pathname) } }
walk(src)
const names = new Set<string>()
for (const f of files) {
  const text = readFileSync(decodeURIComponent(f), "utf8")
  for (const m of text.matchAll(/cookies\s*\.set\(\s*[`"']([^`"'$]+)/g)) names.add(m[1])
  for (const m of text.matchAll(/document\.cookie\s*=\s*[`"']([A-Za-z0-9_]+)=/g)) names.add(m[1])
}
for (const n of names) assert.ok(known(n), `the shop sets a cookie called "${n}": add it to PERSONAL_COOKIES (if it changes what a page shows) or HARMLESS_COOKIES in page-cache.ts`)
assert.ok(names.has("_medusa_cart_id") && names.has("kc_attr"), "the scan should have found the known cookies: if cookies are set another way now, fix this scan")

// The service worker must not fetch pages itself: a page fetched from a worker says `Sec-Fetch-Dest: empty`, which `pageCacheControl`
// refuses, so no visitor with the worker installed (every returning visitor) would ever get a cached page. Navigation preload keeps the
// browser's own page request (found on staging, 25 Nov 2026: pages were MISS then HIT without the worker and BYPASS with it).
const sw = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8")
assert.match(sw, /navigationPreload\.enable\(\)/, "sw.js must switch navigation preload on")
assert.match(sw, /await e\.preloadResponse/, "sw.js must answer a page with the preloaded response before it fetches one itself")
assert.match(sw, /caches\.match\(OFFLINE\)/, "sw.js must still show the offline screen when there is no connection")

console.log("page-cache: all checks passed")
