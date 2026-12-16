// run: node --experimental-strip-types src/lib/util/search-hits.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { searchable, searchHits, searchUrl, SEARCH_ROWS, type FastHit } from "./search-hits.ts"

const p = (title: string, extra: Partial<FastHit> = {}): FastHit => ({
  id: title, handle: title.toLowerCase().replace(/\W+/g, "-"), title, thumbnail: null, collection: null, price: 100, currency_code: "bdt", ...extra,
})
const fmt = (n: number, c: string) => `${c}:${n}`

// a name that fits beats a match that is only in the description, and the order within a rank is the backend's
const rows = searchHits([p("Calcium with vitamin D"), p("Vitamin C 1000"), p("Zinc"), p("Vitamin C Gummies")], "vitamin c", fmt)
assert.deepEqual(rows.map((r) => r.title), ["Vitamin C 1000", "Vitamin C Gummies", "Calcium with vitamin D", "Zinc"])

// at most SEARCH_ROWS rows, even from a pool of 100
assert.equal(searchHits(Array.from({ length: 100 }, (_, i) => p(`Omega ${i}`)), "omega", fmt).length, SEARCH_ROWS)

// a row carries the brand and a price; no price when there is none or it is zero (as getProductPrice did)
assert.deepEqual(searchHits([p("Biotin", { collection: { title: "NOW" }, price: 1250 })], "biotin", fmt)[0], {
  id: "Biotin", handle: "biotin", title: "Biotin", thumbnail: null, brand: "NOW", price: "bdt:1250",
})
assert.equal(searchHits([p("Biotin", { price: null })], "biotin", fmt)[0].price, undefined)
assert.equal(searchHits([p("Biotin", { price: 0 })], "biotin", fmt)[0].price, undefined)
assert.equal(searchHits([p("Biotin", { currency_code: null })], "biotin", fmt)[0].price, undefined)

// two letters at least; the address is the same for everyone and carries the words safely
assert.equal(searchable(" a "), false)
assert.equal(searchable("d3"), true)
assert.equal(searchUrl("  vitamin c&d ", "bd"), "/api/search?q=vitamin+c%26d&cc=bd")
assert.equal(searchUrl("ভিটামিন", "bd"), `/api/search?q=${encodeURIComponent("ভিটামিন")}&cc=bd`)

console.log("search-hits: ok")
