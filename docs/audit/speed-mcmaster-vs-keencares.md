# Speed research: McMaster-Carr compared with KeenCares (25 Nov 2026)

McMaster-Carr (mcmaster.com) is often named as the fastest shop on the web. This note records how it actually works, measured page by page, and the same measurements on keencares.com, so the speed work is based on numbers rather than impressions.

## How it was measured
- Both sites in the same Chrome (the owner's), on the same Mac and network, signed out, desktop window, one page load each unless noted. Probe: Navigation Timing, Paint Timing, Largest Contentful Paint, layout shift, long tasks and Resource Timing, read from the page after 4 to 5 seconds.
- McMaster was also tested earlier in a fresh browser (no service worker, no cache), noted as "cold".
- Not measured: a real phone, a throttled network, signed-in pages (order history, account), search typing, checkout.
- Numbers from one machine vary between runs. One McMaster family page took 4.8 s once and 0.84 s on the repeat; treat single figures as typical, not exact.

## McMaster-Carr's page types
The home page links to about 720 catalogue pages; every page is one of these types.

| Type | Example | First byte | First paint | Main content | Requests | Notes |
|---|---|---|---|---|---|---|
| Home (cold) | `/` | 160 ms | 308 ms | 308 ms | 45 | HTML 15 KB on the wire (82 KB unpacked) |
| Home (repeat) | `/` | 7 ms | 64 ms | 64 ms | 47 | served by the service worker from Cache Storage |
| Top category | `/products/fastening-and-joining/` | 321 ms | 844 ms | 844 ms | 41 | |
| Category with filters | `/products/screws/` | 399 ms | 516 ms | 516 ms | 147 | 92,997 products, 131 images; product data for the whole family downloaded once (about 94 KB on the wire, 1 MB unpacked) |
| Product family table | `.../steel-socket-head-screws~~/` | 310 to 373 ms | 388 to 996 ms | 0.84 to 1.7 s | 9 to 24 | 2,075 table rows, 14,000 elements |
| Part detail | `/91251A051/` | 299 ms | 664 ms | 1,824 ms | 26 | |
| Search | `/products/stainless-steel-hex-bolts/` | 299 ms | 580 ms | 580 ms | 67 | 20,392 results |
| Order (cart) | `/orders` | 304 ms | 436 ms | 1,204 ms | 14 | |
| Order history (sign-in) | `/order-history` | 309 ms | 364 ms | 364 ms | 86 | |
| Help / returns | `/help`, `/returns` | 304 to 306 ms | 408 to 608 ms | 408 to 1,308 ms | 11 to 83 | |

### Moving around inside the site
| Click | Address changes | Content in place | New requests |
|---|---|---|---|
| Home to a top category | 58 ms | about 0.7 s | none at click (hovering had already fetched it) |
| Screws to Socket Head Screws | 138 ms | 365 ms | none |
| Sub-category to the Steel family table | 469 ms | 628 ms | none |
| Click a part number | stays | opens in place under the row | none at click (hovering fetched price and details) |

### How it does it
1. **A page shell that paints before any JavaScript.** About 36 KB of CSS is inside the HTML; there is no stylesheet or script to download before the first paint. A flag in the page (`_isShellCacheable`) marks the shell as the same for everyone.
2. **Personal and page data come separately.** One request started early (`<link rel="preload" as="fetch" href="/init/ShellDynamic...">`) brings the sign-in state and a list of scripts; product data arrives as small data requests. Tracking and surveys (about 15 calls) start after 1.3 s and block nothing.
3. **Scripts load after the paint.** The loader (20 KB) names combined script files that load once the page is visible.
4. **A service worker answers page requests from its own cache.** On a repeat visit the home page paints in 64 ms with no network wait. The cache is cleared when a new version ships.
5. **Prefetch on intent, not on sight.** Hovering a category or a part number fetches that one thing (1 or 2 small requests). Nothing is fetched just because a link is visible.
6. **In-page navigation.** Clicks change the address with `pushState` and swap the content; the browser never reloads the page. A family's data is downloaded once, then sub-categories and filters are worked out in the browser.
7. **Static files cached for a year.** Fonts, logo and pictures are `public, immutable, max-age=31536000`, with `?ver=` in the address, served from Akamai.

## KeenCares, the same pages (production)
| Type | Example | First byte | First paint | Main content | Background requests | Notes |
|---|---|---|---|---|---|---|
| Home | `/` | 1.1 to 2.0 s | 2,320 ms | 2,320 ms | 37 | HTML 80 KB on the wire, 1.25 MB unpacked; 25 scripts (218 KB); 277 KB of fonts |
| All products | `/store` | 737 ms | 844 ms | 844 ms | 55 | |
| Category | `/categories/supplements` | 663 ms | 752 ms | 752 ms | 47 | |
| Product | `/products/...` | 541 to 728 ms | 824 ms | 1.9 to 2.4 s (first visit), 656 ms (repeat) | 34 | photo downloaded by 1.0 s, shown at 1.9 s |
| Search | `/store?q=vitamin` | 682 ms | 748 ms | 748 ms | 56 | |
| Bag | `/cart` | 403 ms | 460 ms | 460 ms | 33 | |
| Sign in | `/account` | 872 ms | 940 ms | 940 ms | 33 | |
| Info page | `/delivery`, `/track` | 483 to 511 ms | 528 to 584 ms | 528 to 584 ms | 38 to 42 | |
| Blog | `/blog`, an article | 600 to 699 ms | 664 to 752 ms | 672 to 764 ms | 30 to 43 | |

Moving around inside KeenCares is already quick: home to a category changed the address in 53 ms and settled in about 100 ms; a category to a product in 52 ms. That speed is paid for by prefetching (next point).

## Where the two differ
| | McMaster-Carr | KeenCares | Gap |
|---|---|---|---|
| First byte of a page | 0.3 s everywhere (7 ms on a repeat visit) | 0.4 to 2.0 s; never cached (`cf-cache-status: DYNAMIC`) | the biggest gap; #221, #222 |
| Repeat visit | page served by the service worker | full trip to the server | no page cache in our service worker |
| Prefetching | on hover only, 1 or 2 small requests | every visible link, **25 to 56 requests per page view**, each a server render of about 0.6 s, none cached (16 different routes from the header, footer and tab bar on the bag page alone) | wasted server work on every visit, which slows every other request |
| HTML size (home) | 15 KB on the wire, 82 KB unpacked | 80 KB on the wire, 1.25 MB unpacked (38% is hydration data) | #232 cuts about a fifth |
| Scripts before the page works | about 5 files, loaded after paint | 25 files, 218 KB, plus 477 KB of inline hydration data | |
| Fonts (home) | about 27 KB each, preloaded, cached a year | 277 KB in production (the fix that makes it about 119 KB, #210, is on staging, not production yet) | promote #210 |
| Product photo | part page: main content 1.8 s | photo arrives at 1.0 s but is drawn at 1.9 s (waits for the streamed part of the page) | #212 |
| Layout shift, long tasks | 0.002 to 0.04; few long tasks | 0 to 0.014; none seen | both fine |
| Edge caching of static files | yes (Akamai, immutable) | yes (Cloudflare, immutable JS/CSS, images 30 days, fonts) | same |

## What to copy, in order
1. **Prefetch on intent.** Stop prefetching every visible link; prefetch when a link is hovered, touched or focused (the pattern the Next.js 16 guide documents: `prefetch={active ? null : false}`). Removes 25 to 56 server renders per page view; clicks stay instant where the shopper showed intent.
2. **Ship the font fix to production** (#210, already on staging): 277 KB to about 119 KB on an English page.
3. **Cacheable page shell for visitors without a bag, login or Bangla cookie** (#221, plan in `deploy/CLOUDFLARE-CACHE.md`): first byte from the Dhaka edge in tens of milliseconds instead of 0.5 to 2 s.
4. **Find the server time per page** with `KC_TIMING=1` (#232) and fix the slowest calls (home, sign-in at 0.87 s, product).
5. **Product page: draw the photo when it arrives** (#212): it waits about 0.9 s for the streamed part of the page.
6. **A lighter home page**: draw sections below the first screen on demand, as McMaster loads its content as data after the shell.
7. **Repeat visits from the service worker**, only after #221, with a version-based reset like McMaster's, so a shopper never sees an old price.
8. **Try inlining the first-paint CSS** and measure it.

Not worth copying: the in-page table layout and 14,000-element pages (a catalogue of 600,000 parts needs them; we do not), and the 15 tracking calls per page.
