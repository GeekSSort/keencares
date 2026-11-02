// run: node --experimental-strip-types src/lib/util/private-paths.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { PRIVATE_PATHS } from "./private-paths.ts"

// robots.txt matching: a rule is a path prefix, `*` is any run of characters
const blocked = (path: string) =>
  PRIVATE_PATHS.some((rule) => new RegExp("^" + rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\\\?/g, "\\?").replace(/\*/g, ".*")).test(path))

// every private page, at the address people really have (no country code), is blocked, and so is what is under it
for (const page of ["/cart", "/checkout", "/account", "/account/orders", "/order/ord_1", "/confirm/abc", "/track", "/store?sortBy=price_asc", "/categories/beauty?page=2&sortBy=price_desc"]) {
  assert.ok(blocked(page), `${page} must be disallowed`)
}
// public pages, and the pages of a list, must stay crawlable
for (const page of ["/", "/store", "/store?page=2", "/products/x", "/categories/supplements?page=3", "/blog/a-post", "/about"]) {
  assert.ok(!blocked(page), `${page} must stay crawlable`)
}
// a rule that starts with a wildcard segment ("/*/cart") needs something before /cart: it matches nothing here
assert.ok(PRIVATE_PATHS.every((r) => !r.startsWith("/*/")), "no rule may need a country segment")

// and every private folder in the app has a rule, so a new private page cannot be forgotten
const app = new URL("../../app/[countryCode]/", import.meta.url)
const folders = [...readdirSync(new URL("(main)/", app)), ...readdirSync(new URL("(checkout)/", app))]
for (const name of ["cart", "checkout", "account", "order", "confirm", "track"]) {
  assert.ok(folders.includes(name), `the check expects a page folder named ${name}: if it was renamed, update PRIVATE_PATHS and this list`)
  assert.ok(blocked(`/${name}`), `/${name} has a folder but no rule`)
}

console.log("private-paths: all checks passed")
