# Cloudflare cache rules for the shop (DRAFT, not applied)

Written 25 Nov 2026 after reading the live zone (Free plan, keencares.com). Ticket: #221. **Rule A was added in Cloudflare on 25 Nov 2026** (rule 4, active; `sitemap.xml` went MISS then HIT, `robots.txt` HIT). The origin work for Rule B is done (below); **Rule B has not been added**, so no page is cached yet.

## What is already set (Caching > Cache Rules, in this order)
1. **Shop resized images**: `https://keencares.com/_next/image*`, eligible for cache.
2. **Uploads on api (long cache)**: `https://api.keencares.com/static/*`, browser TTL, eligible for cache, edge TTL.
3. **Service worker (never cache)**: `https://*keencares.com/sw.js`, bypass cache.

Measured on the live site: JS and CSS (`/_next/static`) HIT with a 1-year immutable header, resized pictures HIT (AVIF), fonts and API pictures HIT after the first request. Pages (`/`, `/store`, product) are `no-store` and `DYNAMIC`; `sitemap.xml` is `DYNAMIC`.

## Rule A: sitemap and robots (safe to add today)
Nothing personal is in these two files, so the rule can go in before any code change.

- Name: `Sitemap and robots`
- Expression (Edit expression):
  ```
  (http.host eq "keencares.com" and http.request.uri.path in {"/sitemap.xml" "/robots.txt"})
  ```
- Cache eligibility: **Eligible for cache**
- Edge TTL: **Ignore cache-control header and use this TTL**, 1 hour
- Browser TTL: **Respect origin**
- Place it after the three existing rules.

Check afterwards (twice, the second must say HIT):
```bash
curl -sI https://keencares.com/sitemap.xml | grep -i cf-cache-status
```

## Rule B: shop pages for visitors with no personal cookie (the origin work is done; add this rule to switch caching on)
**Until this rule exists Cloudflare caches no HTML at all** (it only caches file types by default), so the origin work below changes nothing for visitors yet except that the cookie `_medusa_cache_id` is gone. The rule only makes pages *eligible*; the shop decides which responses are kept, with the header `Cloudflare-CDN-Cache-Control: max-age=120, stale-while-revalidate=1800` (checked against Cloudflare's documentation on 25 Nov 2026: it is evaluated before `Cache-Control`, Cloudflare consumes it and does not send it to browsers, and it works on the Free plan). Browsers still get `private, no-store`.

- Name: `Shop pages, anonymous only`
- Expression:
  ```
  (http.host eq "keencares.com"
   and (http.request.method eq "GET" or http.request.method eq "HEAD")
   and http.request.uri.query eq ""
   and not http.cookie contains "_medusa_cart_id"
   and not http.cookie contains "_medusa_jwt"
   and not http.cookie contains "_medusa_locale"
   and not http.cookie contains "_kc_order_"
   and not http.cookie contains "kc_lang"
   and not any(http.request.headers["accept"][*] contains "text/markdown")
   and not starts_with(http.request.uri.path, "/account")
   and not starts_with(http.request.uri.path, "/cart")
   and not starts_with(http.request.uri.path, "/checkout")
   and not starts_with(http.request.uri.path, "/order")
   and not starts_with(http.request.uri.path, "/confirm")
   and not starts_with(http.request.uri.path, "/track")
   and not starts_with(http.request.uri.path, "/_next/"))
  ```
  The cookie, query, `Accept: text/markdown` (the shop answers agents with Markdown at the same address) and private-path conditions are a **second lock**: `storefront/src/lib/util/page-cache.ts` (called from `proxy.ts`) makes the same decision at the origin and sends the header only for a GET or HEAD of a public page address, with no query string, no `Authorization`, no personal cookie and `Sec-Fetch-Dest` absent or `document` (a browser's data fetch for a link tap says `empty`). Keep the cookie list here the same as `PERSONAL_COOKIES` there: `page-cache.check.mts` fails when the shop starts setting a cookie nobody thought about.
- Cache eligibility: **Eligible for cache**
- Edge TTL: **Use cache-control header if present, bypass cache if not** (the origin decides; with no header the page stays uncached)
- Browser TTL: **Respect origin**
- Cache key: leave the default (cookies are not part of it, which is why the cookie conditions above matter).
- Order: above Rule A is fine; the `/_next/` paths are already handled by their own headers.

A visitor with a bag, a login or Bangla chosen skips this rule and gets the live page, so one person's bag or name can never be handed to another.

## Origin work (done in the storefront, 25 Nov 2026)
1. `proxy.ts` no longer sets `_medusa_cache_id` (a response with `Set-Cookie` is never cached by Cloudflare). The cache tags fall back to `<tag>-all` for a visitor without it (`lib/data/cookies.ts`); a visitor who already has the cookie keeps it.
2. Language: `kc_lang` is a personal cookie. No cookie means English and cacheable; a Bangla visitor gets the live page. (Cleaner later: language in the address.)
3. The bag count and the customer are read from cookies in the shared layout, so every page is rendered on demand: that is fine, because Cloudflare keeps the *response*, not a static page, and an anonymous visitor's response is the same for everyone.
4. `Cloudflare-CDN-Cache-Control: max-age=120, stale-while-revalidate=1800` for the requests above, nothing for the rest. **Not `s-maxage`**: Cloudflare disables stale-while-revalidate when `s-maxage` is present. Asynchronous stale-while-revalidate is live on Free zones since 26 Feb 2026 (the first request after expiry gets the stale copy at once, status `UPDATING`).
5. `deploy/dokploy-deploy.sh` has `purge_cdn`: after a deploy that passed its checks it purges Cloudflare's cache **when `CF_ZONE_ID` and `CF_API_TOKEN` are in the stack's environment** (Dokploy, production stack). A cached page can name script files of the build that was just replaced for up to two minutes (60 s fresh plus 60 s stale), so without the purge a visitor could get a page whose scripts 404. **To switch it on (the owner's step):** Cloudflare > My Profile > API Tokens > Create Token > custom token with `Zone > Cache Purge > Purge` for the keencares.com zone only; add `CF_ZONE_ID` (Overview page of the zone, right column) and `CF_API_TOKEN` to the production stack's environment in Dokploy; no redeploy is needed for the variables to be read at the next deploy. Without them the deploy says so and the pages expire by themselves.

## Test on staging before production
Staging sits behind Cloudflare Access, so use the Access service token or test in a signed-in browser. Copy Rule B with `staging.keencares.com` as the host first.
1. Anonymous, twice: second `cf-cache-status` must be `HIT`, and the page must carry no `Set-Cookie`.
2. With a cart cookie (add an item, then reload): `cf-cache-status` must be `DYNAMIC` or `BYPASS`, and the bag must show the item.
3. Signed in: account, cart, checkout and order pages are never `HIT`.
4. Switch to Bangla: the next request carries `kc_lang`, is not `HIT`, and shows Bangla.
5. Two browsers (one signed in, one anonymous) on the same product page at the same time: the anonymous one must never show the other's name or bag.
6. Deploy twice and confirm no page references a missing script file.

Roll back: disable Rule B (the toggle on the rule). Pages go back to `DYNAMIC`.

### What the staging test found (25 Nov 2026, rule added for `staging.keencares.com` only)
- **Works:** anonymous page `MISS` then `HIT` (time to first byte about 700 ms to 15 ms); a page with the `kc_lang` cookie is not cached and comes back in Bangla; a query string is not cached; static scripts `HIT` as before; the rule matched in Cloudflare's rule simulator for an anonymous request.
- **Browser TTL must be set in the rule to "Respect origin TTL".** Left empty, the zone's own Browser Cache TTL (4 hours by default) is applied to a cached page and browsers were sent `Cache-Control: private, max-age=14400, must-revalidate`: the browser kept the page for four hours (a Back button could show an old bag count). With "Respect origin TTL" the page is `HIT` at Cloudflare and the browser does not store it. "Override" needs at least 1 second and still lets the browser keep a copy; do not use it.
- **The service worker made every page `BYPASS`** for a visitor who had it installed: `public/sw.js` answered pages with `fetch(req)`, and a page fetched from a worker says `Sec-Fetch-Dest: empty`, which `pageCacheControl` refuses. Cloudflare then reports `BYPASS` (eligible, but the response carries no CDN header). `sw.js` now turns on navigation preload and answers a page with the browser's own request (`await e.preloadResponse`), so the shop sees `document` again. `page-cache.check.mts` checks that sw.js keeps doing so. A worker that is already installed updates on the visitor's next visit (the file changed, `VERSION` is `kc-v2`).
- **How to read `cf-cache-status` of a page in a browser:** `performance.getEntriesByType("navigation")[0].serverTiming` has `cfCacheStatus` (a `fetch()` from the page says `Sec-Fetch-Dest: empty`, so it is never a good test). To test as a first-time visitor, delete the site's cookies and unregister the worker first, because the shop's cookies (`_medusa_cart_id`, `_medusa_jwt`, `_kc_order_*`) are HttpOnly and a script cannot clear them.

## Other findings from the same review (not part of the rules)
- Security > Security rules has no custom rule and no rate-limit rule (Free allows 5 and 1). Suggested: one rate-limit rule on sign-in and checkout, because the app's own limit is per server and in memory.
- The server IP (`169.58.227.117`) is a plain proxied record. `deploy/cloudflare-only.sh` has not been run, so a visitor who knows the IP can skip Cloudflare.
- Tiered Cache is off and Smart Shield needs a paid plan; Early Hints and Speed Brain are off (could help the home page, needs testing).
