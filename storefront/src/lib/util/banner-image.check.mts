// run: node --experimental-strip-types src/lib/util/banner-image.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { canOptimise } from "./banner-image.ts"

const hosts = ["localhost", "cdn.shopify.com", "api.keencares.com"]

// pictures uploaded in admin, and the Shopify ones, are resized
assert.equal(canOptimise("https://api.keencares.com/static/1793-poster.png", hosts), true)
assert.equal(canOptimise("https://cdn.shopify.com/s/files/x.jpg", hosts), true)
assert.equal(canOptimise("http://localhost:9000/static/a.png", hosts), true)

// any other address is shown as it is (next/image would refuse it), and so is a value that is not an address at all
assert.equal(canOptimise("https://example.com/poster.png", hosts), false)
assert.equal(canOptimise("https://api.keencares.com.evil.test/a.png", hosts), false)
assert.equal(canOptimise("/relative/poster.png", hosts), false)
assert.equal(canOptimise("", hosts), false)

console.log("banner-image: all checks passed")
