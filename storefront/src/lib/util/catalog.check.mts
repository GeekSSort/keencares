// run: node --experimental-strip-types src/lib/util/catalog.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { activeCount, counts, matches, NO_FILTER, priceCeiling, sortItems, taka, type CatalogItem } from "./catalog.ts"

const item = (id: string, price: number, extra: Partial<CatalogItem> = {}): CatalogItem => ({
  id, handle: id, title: id, thumbnail: null, price: `৳${price}`, priceNumber: price, original: null,
  brand: null, inStock: true, variantId: null, created: 0, types: [], ...extra,
})
const a = item("a", 400, { brand: { handle: "x", title: "X" }, created: 3 })
const b = item("b", 1790, { brand: { handle: "x", title: "X" }, created: 1 })
const c = item("c", 255, { brand: { handle: "y", title: "Y" }, inStock: false, created: 2 })
const list = [a, b, c]

// a page with no kinds has no type filter, and brands are counted, biggest first
const n = counts(list)
assert.deepEqual(n.types, [])
assert.deepEqual(n.brands.map((x) => [x.handle, x.n]), [["x", 2], ["y", 1]])
// a kind a page offers is listed only when a product is in it
assert.deepEqual(counts([item("d", 10, { types: ["lotions"] })], [{ key: "lotions", en: "Lotions", bn: "লোশন" }, { key: "soap", en: "Soap", bn: "সাবান" }]).types.map((t) => t.key), ["lotions"])

// filters: brand, price range, stock
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, brands: ["x"] })).map((i) => i.id), ["a", "b"])
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, min: 300, max: 1000 })).map((i) => i.id), ["a"])
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, inStock: true })).map((i) => i.id), ["a", "b"])
assert.equal(activeCount({ ...NO_FILTER, brands: ["x"], max: 500, inStock: true }), 3)

// sorting
assert.deepEqual(sortItems(list, "new").map((i) => i.id), ["a", "c", "b"])
assert.deepEqual(sortItems(list, "picked").map((i) => i.id), list.map((i) => i.id))
assert.deepEqual(sortItems(list, "price_asc").map((i) => i.id), ["c", "a", "b"])
assert.deepEqual(sortItems(list, "price_desc").map((i) => i.id), ["b", "a", "c"])

// the slider's top: the dearest product up to the next 1,000, never below 1,000
assert.equal(priceCeiling(list), 2000)
assert.equal(priceCeiling([item("z", 50)]), 1000)
assert.equal(taka(12500), "৳12,500")
console.log("catalog: all checks passed")
