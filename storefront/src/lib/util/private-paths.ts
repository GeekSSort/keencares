/**
 * Pages a search engine should never list: the bag, checkout, account, order, confirmation and tracking pages, and sorted lists (the app sorts with ?sortBy=).
 * The shop's addresses have no country code (`/cart`, not `/bd/cart`), so these are plain. A rule such as `/*\/cart` needs a
 * segment before `/cart` and matches nothing. `?page=` is not blocked: the lists no longer have pages (they load as you scroll), but old
 * `?page=2` links still open the list. Every product is reached through sitemap.xml. Checked against the real page folders by
 * private-paths.check.mts.
 */
export const PRIVATE_PATHS = ["/cart", "/checkout", "/account", "/order", "/confirm", "/track", "/*?*sortBy="]
