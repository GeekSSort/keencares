# Cloudflare cache rules for the shop (DRAFT, not applied)

Written 25 Nov 2026 after reading the live zone (Free plan, keencares.com). Ticket: #221. **Rule A was added in Cloudflare on 25 Nov 2026** (rule 4, active; `sitemap.xml` went MISS then HIT, `robots.txt` HIT). Rule B has not been added.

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

## Rule B: shop pages for visitors with no personal cookie (add ONLY after the origin work)
Do not add this before the origin sends cacheable headers (see "Origin work"). Today the origin says `no-store`, and this rule is built to obey the origin, so adding it early would change nothing; adding a stronger version (ignoring the origin) would be dangerous, so do not.

- Name: `Shop pages, anonymous only`
- Expression:
  ```
  (http.host eq "keencares.com"
   and http.request.method eq "GET"
   and not http.cookie contains "_medusa_cart_id"
   and not http.cookie contains "_medusa_jwt"
   and not http.cookie contains "kc_lang"
   and not starts_with(http.request.uri.path, "/account")
   and not starts_with(http.request.uri.path, "/cart")
   and not starts_with(http.request.uri.path, "/checkout")
   and not starts_with(http.request.uri.path, "/order")
   and not starts_with(http.request.uri.path, "/confirm")
   and not starts_with(http.request.uri.path, "/track")
   and not starts_with(http.request.uri.path, "/_next/"))
  ```
- Cache eligibility: **Eligible for cache**
- Edge TTL: **Use cache-control header if present, bypass cache if not** (the origin decides; a `no-store` page stays uncached)
- Browser TTL: **Respect origin**
- Cache key: leave the default (cookies are not part of it, which is why the cookie conditions above matter).
- Order: above Rule A is fine; the `/_next/` paths are already handled by their own headers.

A visitor with a bag, a login or Bangla chosen skips this rule and gets the live page, so one person's bag or name can never be handed to another.

## Origin work that must land first (storefront)
1. `proxy.ts` must stop setting `_medusa_cache_id` on page responses (it sets it on every first visit). Create it when a bag is first used instead.
2. Language: `getT()` reads `kc_lang` on the server, which makes every page dynamic. Treat "no `kc_lang` cookie" as English and cacheable. (Cleaner later: language in the address.)
3. The bag count and customer name are read from cookies in the shared layout; they must not make the route dynamic (Next 16 `cacheComponents` / `use cache`, or load them in the browser).
4. For requests with none of the cookies above, send `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`; for everything else keep `private, no-store`.
5. After a deploy, purge the zone (a cached page can name script files from the old build for up to a minute and a half). Add a purge call to `deploy/dokploy-deploy.sh` with an API token limited to cache purge.

## Test on staging before production
Staging sits behind Cloudflare Access, so use the Access service token or test in a signed-in browser. Copy Rule B with `staging.keencares.com` as the host first.
1. Anonymous, twice: second `cf-cache-status` must be `HIT`, and the page must carry no `Set-Cookie`.
2. With a cart cookie (add an item, then reload): `cf-cache-status` must be `DYNAMIC` or `BYPASS`, and the bag must show the item.
3. Signed in: account, cart, checkout and order pages are never `HIT`.
4. Switch to Bangla: the next request carries `kc_lang`, is not `HIT`, and shows Bangla.
5. Two browsers (one signed in, one anonymous) on the same product page at the same time: the anonymous one must never show the other's name or bag.
6. Deploy twice and confirm no page references a missing script file.

Roll back: disable Rule B (the toggle on the rule). Pages go back to `DYNAMIC`.

## Other findings from the same review (not part of the rules)
- Security > Security rules has no custom rule and no rate-limit rule (Free allows 5 and 1). Suggested: one rate-limit rule on sign-in and checkout, because the app's own limit is per server and in memory.
- The server IP (`169.58.227.117`) is a plain proxied record. `deploy/cloudflare-only.sh` has not been run, so a visitor who knows the IP can skip Cloudflare.
- Tiered Cache is off and Smart Shield needs a paid plan; Early Hints and Speed Brain are off (could help the home page, needs testing).
