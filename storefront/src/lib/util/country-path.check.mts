// run: node --experimental-strip-types src/lib/util/country-path.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { publicPath, relPath } from "./country-path.ts"

// the default country has no prefix; another country would keep it
assert.equal(publicPath("bd", "/products/x", "bd"), "/products/x")
assert.equal(publicPath("bd", "", "bd"), "/")
assert.equal(publicPath("bd", "/", "bd"), "/")
assert.equal(publicPath("bd", "/store?q=a&page=2", "bd"), "/store?q=a&page=2")
assert.equal(publicPath("us", "/store", "bd"), "/us/store")
assert.equal(publicPath("BD", "/cart", "bd"), "/cart")

// the path inside the country, from either form of the address
assert.equal(relPath("/", "bd"), "")
assert.equal(relPath("/bd", "bd"), "")
assert.equal(relPath("/bd/", "bd"), "")
assert.equal(relPath("/store", "bd"), "/store")
assert.equal(relPath("/bd/store", "bd"), "/store")
assert.equal(relPath("/products/vitamin-c/", "bd"), "/products/vitamin-c")
// a path that only starts with the letters of the code is not a prefix
assert.equal(relPath("/bdx/store", "bd"), "/bdx/store")

console.log("country-path: all checks passed")
