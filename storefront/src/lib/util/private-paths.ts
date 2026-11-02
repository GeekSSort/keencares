/**
 * Pages a search engine should never list: the bag, checkout, account, order, confirmation and tracking pages, and sorted lists (the app sorts with ?sortBy=).
 * The shop's addresses have no country code (`/cart`, not `/bd/cart`), so these are plain. A rule such as `/*\/cart` needs a
 * segment before `/cart` and matches nothing. `?page=` is deliberately NOT blocked: page 2, 3... of the store and category lists
 * are the only links to most products. Checked against the real page folders by private-paths.check.mts.
 */
export const PRIVATE_PATHS = ["/cart", "/checkout", "/account", "/order", "/confirm", "/track", "/*?*sortBy="]
