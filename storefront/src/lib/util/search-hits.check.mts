// run: node --experimental-strip-types src/lib/util/search-hits.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { answerMemory, searchable, searchHits, searchKey, searchUrl, SEARCH_ROWS, type FastHit } from "./search-hits.ts"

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

// search starts at the first letter; spaces alone are no search; the address is the same for everyone and carries the words safely
assert.equal(searchable(" a "), true)
assert.equal(searchable("ভ"), true)
assert.equal(searchable("   "), false)
assert.equal(searchable("d3"), true)
assert.equal(searchUrl("  vitamin c&d ", "bd"), "/api/search?q=vitamin+c%26d&cc=bd")
assert.equal(searchUrl("ভিটামিন", "bd"), `/api/search?q=${encodeURIComponent("ভিটামিন")}&cc=bd`)

// the memory: one key however it was typed, the oldest dropped first, a used answer kept longer
assert.equal(searchKey("  Vitamin   C "), "vitamin c")
const mem = answerMemory<number>(2)
mem.set("Vit", 1)
assert.equal(mem.get(" vit "), 1)
mem.set("vita", 2)
mem.get("vit") // used: now the newest
mem.set("vitam", 3) // drops "vita", the oldest
assert.equal(mem.get("vita"), undefined)
assert.equal(mem.get("vit"), 1)
assert.equal(mem.get("vitam"), 3)
// an old answer is forgotten
let clock = 0
const timed = answerMemory<number>(10, 1000, () => clock)
timed.set("zinc", 7)
clock = 999
assert.equal(timed.get("zinc"), 7)
clock = 2001
assert.equal(timed.get("zinc"), undefined)

console.log("search-hits: ok")
