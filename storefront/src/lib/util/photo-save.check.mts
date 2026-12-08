// run: node --experimental-strip-types src/lib/util/photo-save.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { photoSource, saveHref, saveName } from "./photo-save.ts"

const origin = "https://keencares.com"
const shopify = "https://cdn.shopify.com/s/files/1/0660/4908/1409/files/now-foods-vitamin-d-3-k-2-2025991.jpg"

// what next/image shows is unwrapped to the photo itself
assert.equal(photoSource(`/_next/image?url=${encodeURIComponent(shopify)}&w=640&q=75`, origin), shopify)
assert.equal(photoSource(`https://keencares.com/_next/image?url=${encodeURIComponent(shopify)}&w=640&q=75`, origin), shopify)
// a picture that is not optimised is its own address
assert.equal(photoSource("https://api.keencares.com/static/1793-x.png", origin), "https://api.keencares.com/static/1793-x.png")
// nothing usable: no url inside, a data: picture, garbage
assert.equal(photoSource("/_next/image?w=640", origin), null)
assert.equal(photoSource("data:image/png;base64,AAAA", origin), null)
assert.equal(photoSource("", origin), "https://keencares.com/")

// the download address carries the photo, encoded
assert.equal(saveHref(shopify), `/api/photo?u=${encodeURIComponent(shopify)}`)

// file names: the shop's name, then the photo's own name made safe
assert.equal(saveName(shopify), "keencares-now-foods-vitamin-d-3-k-2-2025991.jpg")
assert.equal(saveName("https://api.keencares.com/static/A%20B_C.PNG"), "keencares-a-20b-c.jpg")
assert.equal(saveName("not a url"), "keencares-photo.jpg")

console.log("photo-save: all checks passed")
