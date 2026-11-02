// run: node --experimental-strip-types src/lib/util/seo.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { cleanSnippet, productTitle, sitemapSlug } from "./seo.ts"

// the search title
assert.equal(productTitle("NOW Vitamin D-3 5000 IU"), "NOW Vitamin D-3 5000 IU Price in Bangladesh")
assert.equal(productTitle("kirkland signature calcium"), "Kirkland signature calcium Price in Bangladesh") // upper-cased first letter
const long = "Nature's Bounty Ultra Strength Hair Skin and Nails Extra Strength 250 Softgels"
assert.equal(productTitle(long), long) // already too long: left as it is, no suffix
assert.ok(productTitle("x".repeat(40)).length + " | KeenCares".length <= 70)

// writer's scaffolding stays out of a snippet
assert.equal(cleanSnippet("Product Description: A gentle baby lotion. Focus Keywords: baby lotion BD"), "A gentle baby lotion.")
assert.equal(cleanSnippet("· kodomo baby lotion Bangladesh gentle care"), "kodomo baby lotion Bangladesh gentle care")
assert.equal(cleanSnippet("Soothes dry skin. Many people search for: dry skin cream"), "Soothes dry skin.")
assert.equal(cleanSnippet(null), "")
assert.equal(cleanSnippet("A plain, fine description."), "A plain, fine description.")

// Bangla slugs are encoded once (a raw slug and an encoded one give the same address)
assert.equal(sitemapSlug("কোলাজেন"), "%E0%A6%95%E0%A7%8B%E0%A6%B2%E0%A6%BE%E0%A6%9C%E0%A7%87%E0%A6%A8")
assert.equal(sitemapSlug(sitemapSlug("কোলাজেন")), sitemapSlug("কোলাজেন"))
assert.equal(sitemapSlug("plain-slug"), "plain-slug")

console.log("seo: all checks passed")
