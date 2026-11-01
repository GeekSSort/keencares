// run: node --experimental-strip-types src/lib/util/blog-products.check.mts
import assert from "node:assert"
import { linkedProductHandles, productTerms, rankProductsForPost } from "./blog-products.ts"
import { searchScore } from "./search-rank.ts"

// links: relative, with the shop's address, with a country, repeated, encoded
assert.deepStrictEqual(
  linkedProductHandles(
    "See [a](/products/now-magnesium) and [b](https://keencares.com/products/neocell-collagen) and [c](/bd/products/zinc-50) and [again](/products/now-magnesium) and [x](/store) and [d](/products/%E0%A6%95%E0%A7%8B)"
  ),
  ["now-magnesium", "neocell-collagen", "zinc-50", "কো"]
)
assert.deepStrictEqual(linkedProductHandles("no links here"), [])

// terms: a short tag with no generic word is a phrase; generic words and Bangla tags are dropped
const t = productTerms({
  title: "ঘুম না হলে ম্যাগনেসিয়াম গ্লাইসিনেট কি সত্যিই কাজ করে? NOW Magnesium Glycinate",
  tags: ["Magnesium Glycinate", "Magnesium deficiency", "Sleep Supplement", "ভালো ঘুমের উপায়", "best collagen supplement in Bangladesh", "NeoCell Super Collagen"],
})
assert.ok(t.includes("Magnesium Glycinate"), "phrase")
assert.ok(t.includes("NeoCell Super Collagen"))
assert.ok(!t.some((x) => /bangladesh|best|supplement/i.test(x)), "generic words are not terms")
assert.ok(!t.some((x) => /[অ-হ]/.test(x)), "no Bangla")
assert.ok(t.indexOf("Magnesium Glycinate") < t.indexOf("Magnesium"), "phrases come before single words")

// ranking: the product that fits the phrase first; a product that fits nothing is left out
const pool = [{ title: "Calcium + D3 Tablets" }, { title: "NOW Magnesium Glycinate 180 Capsules" }, { title: "Magnesium Oxide 400mg" }, { title: "Vitamin C 1000" }]
const r = rankProductsForPost(pool, ["Magnesium Glycinate", "Magnesium"], searchScore).map((p) => p.title)
assert.deepStrictEqual(r, ["NOW Magnesium Glycinate 180 Capsules", "Magnesium Oxide 400mg"])
assert.deepStrictEqual(rankProductsForPost(pool, ["zinc"], searchScore), [])
console.log("blog-products: ok")
