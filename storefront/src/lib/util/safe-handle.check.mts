// run: node --experimental-strip-types src/lib/util/safe-handle.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { isSafeHandle } from "./safe-handle.ts"

assert.equal(isSafeHandle("nature-s-bounty"), true)
assert.equal(isSafeHandle("21st-century"), true) // starts with a digit: fine
assert.equal(isSafeHandle("Olay_2"), true)
// the two live sitemap entries that answered 404
assert.equal(isSafeHandle("/Himalaya"), false)
assert.equal(isSafeHandle("21st Century"), false)
assert.equal(isSafeHandle(""), false)
assert.equal(isSafeHandle(null), false)
assert.equal(isSafeHandle(undefined), false)
assert.equal(isSafeHandle("-leading"), false)
assert.equal(isSafeHandle("a/b"), false)
assert.equal(isSafeHandle("কোলাজেন"), false) // Bangla goes through sitemapSlug, not here

console.log("safe-handle: all checks passed")
