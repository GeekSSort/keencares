/**
 * Which page responses may be kept by Cloudflare (and any other shared cache) for a minute.
 *
 * A page is cacheable only when it shows the same thing to everyone: a GET or HEAD of a public page address with no query string, from a
 * visitor who carries none of the cookies that change what a page shows (the bag, the sign-in, the language, an order just placed).
 * Everything else keeps Next's own `private, no-store`. Cloudflare's cache rule repeats the cookie conditions as a second lock
 * (deploy/CLOUDFLARE-CACHE.md), but this decision is made here, at the origin, so a mistake in the rule cannot leak a personal page.
 *
 * Pure (no imports): `proxy.ts` calls it, `page-cache.check.mts` tests it.
 */

/**
 * What Cloudflare is told, in the header `Cloudflare-CDN-Cache-Control` (it applies to Cloudflare's cache only and wins over `Cache-Control`
 * there): one minute fresh, then up to one more minute served at once while Cloudflare asks the shop for a new copy (so a changed price or stock shows within two minutes at worst). Browsers still get
 * Next's `private, no-store`, so a browser never keeps a page, the Back button never shows an old bag, and nothing changes for a visitor.
 */
export const PUBLIC_CACHE_CONTROL = "max-age=60, stale-while-revalidate=60"
export const CDN_CACHE_HEADER = "Cloudflare-CDN-Cache-Control"

/** pages that look the same to every visitor with none of the cookies below */
export const PUBLIC_EXACT = ["/", "/store", "/blog", "/bundles", "/categories", "/winter", "/about", "/contact", "/delivery", "/faq", "/returns", "/terms", "/privacy"]
export const PUBLIC_PREFIXES = ["/products/", "/categories/", "/collections/", "/blog/"]
/** pages that are about one person (the bag, checkout, account, an order, tracking, a confirmation): never shared */
export const PRIVATE_PAGES = ["cart", "checkout", "account", "order", "confirm", "track"]

/** cookies that change what a page shows to one person: the bag, the sign-in, the language, the language of the cart, an order just placed */
export const PERSONAL_COOKIES = ["_medusa_cart_id", "_medusa_jwt", "_medusa_locale", "kc_lang"]
export const PERSONAL_COOKIE_PREFIXES = ["_kc_order_"]
/** cookies the shop sets that never change a page (kept so the check below knows every cookie was thought about) */
export const HARMLESS_COOKIES = ["_medusa_cache_id", "kc_attr"]

export const isPersonalCookie = (name: string) => PERSONAL_COOKIES.includes(name) || PERSONAL_COOKIE_PREFIXES.some((p) => name.startsWith(p))

export function isPublicPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  return PUBLIC_EXACT.includes(path) || PUBLIC_PREFIXES.some((p) => path.startsWith(p) && path.length > p.length)
}

/** the value of `Cloudflare-CDN-Cache-Control` to send, or null to send none (the page stays uncached, as Next made it: private, no-store) */
export function pageCacheControl(r: { method: string; pathname: string; search: string; cookieNames: string[]; authorization: boolean; fetchDest: string | null }): string | null {
  if (r.method !== "GET" && r.method !== "HEAD") return null
  // Next's own data requests (a tap on a link, a prefetch) have the page's address, and inside `proxy.ts` Next has already taken the
  // `?_rsc=` and the RSC header off the request, so they cannot be told apart by those. A browser says what a request is for in
  // `Sec-Fetch-Dest`: `document` for a page opened, `empty` for a data fetch. Anything else is not a page view and is not shared.
  // No header at all (a crawler, curl, an old browser) is a plain page view. Only whole HTML pages are shared for now.
  if (r.fetchDest !== null && r.fetchDest !== "document") return null
  if (r.search) return null // a query string: search, sorting, Next's own `?_rsc=` requests, tracking links
  if (r.authorization) return null
  if (!isPublicPath(r.pathname)) return null
  if (r.cookieNames.some(isPersonalCookie)) return null
  return PUBLIC_CACHE_CONTROL
}
