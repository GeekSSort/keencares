// run: node --experimental-strip-types src/lib/util/winter.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { activeCount, counts, matches, NO_FILTER, priceCeiling, sortItems, typesOf, type WinterItem } from "./winter.ts"

// the product names in the Figma design land in the design's groups
assert.deepEqual(typesOf("Johnson's Milk + Rice Baby Cream 100g"), ["creams", "baby"])
assert.deepEqual(typesOf("Johnson's Baby Lotion Baby Soft Skin 200ml"), ["body-lotions", "baby"])
assert.deepEqual(typesOf("Enchanteur Satin White Perfumed Lotion 400ml"), ["body-lotions"])
assert.deepEqual(typesOf("NIVEA Crème 150ml x 2 – Deep Moisturizing Cream"), ["creams"])
assert.deepEqual(typesOf("Nivea Cocoa Butter Body Cream 200ml"), ["creams"])
assert.deepEqual(typesOf("Nivea Extra Bright Double Moisture Body Lotion 550ml"), ["body-lotions"])
assert.deepEqual(typesOf("Dove Intense Repair Shampoo 340ml"), ["hair"])
assert.deepEqual(typesOf("Emami 7 Oils in One Damage Control Hair Oil"), ["hair"])
// a cream bar is a soap, not a cream
assert.deepEqual(typesOf("Dove Beauty Cream Bar 100g"), ["bath"])
assert.deepEqual(typesOf("Nature's Bounty Hair, Skin and Nails, 250 Softgels"), [])
assert.deepEqual(typesOf("Dove Beauty Cream Bar Moisturising Cream 125gm"), ["bath"])
// a name with none of the words is in no group (it is still listed)
assert.deepEqual(typesOf("Vaseline Lip Therapy"), [])

const item = (id: string, price: number, extra: Partial<WinterItem> = {}): WinterItem => ({
  id, handle: id, title: id, thumbnail: null, price: `৳${price}`, priceNumber: price, original: null,
  brand: null, inStock: true, variantId: null, created: 0, types: [], ...extra,
})
const nivea = { handle: "nivea", title: "Nivea" }
const dove = { handle: "dove", title: "Dove" }
const list = [
  item("a", 400, { brand: nivea, types: ["creams"], created: 3 }),
  item("b", 1790, { brand: nivea, types: ["body-lotions"], created: 1 }),
  item("c", 255, { brand: dove, types: ["bath"], inStock: false, created: 2 }),
]

// any chosen type, any chosen brand, the price range, in stock
assert.equal(list.filter((i) => matches(i, NO_FILTER)).length, 3)
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, types: ["creams", "bath"] })).map((i) => i.id), ["a", "c"])
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, brands: ["dove"] })).map((i) => i.id), ["c"])
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, min: 300, max: 1000 })).map((i) => i.id), ["a"])
assert.deepEqual(list.filter((i) => matches(i, { ...NO_FILTER, inStock: true })).map((i) => i.id), ["a", "b"])

// sorting
assert.deepEqual(sortItems(list, "new").map((i) => i.id), ["a", "c", "b"])
assert.deepEqual(sortItems(list, "price_asc").map((i) => i.id), ["c", "a", "b"])
assert.deepEqual(sortItems(list, "price_desc").map((i) => i.id), ["b", "a", "c"])

// the numbers beside the filters, and the slider's top
const c = counts(list)
assert.deepEqual(c.types.map((t) => [t.key, t.n]), [["body-lotions", 1], ["creams", 1], ["bath", 1]])
assert.deepEqual(c.brands.map((b) => [b.handle, b.n]), [["nivea", 2], ["dove", 1]])
assert.equal(priceCeiling(list), 2000)
assert.equal(priceCeiling([]), 1000)
assert.equal(activeCount({ ...NO_FILTER, types: ["hair"], max: 1000, inStock: true }), 3)

console.log("winter: all checks passed")
