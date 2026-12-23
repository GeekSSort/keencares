// run: node --experimental-strip-types src/lib/util/seo.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { cleanSnippet, hasRealName, productDescription, productTitle, shortName, sitemapSlug, tidyName } from "./seo.ts"

// the search title
assert.equal(productTitle("NOW Vitamin D-3 5000 IU"), "NOW Vitamin D-3 5000 IU Price in Bangladesh")
assert.equal(productTitle("kirkland signature calcium"), "Kirkland signature calcium Price in Bangladesh") // upper-cased first letter
const long = "Nature's Bounty Ultra Strength Hair Skin and Nails Extra Strength 250 Softgels"
assert.equal(productTitle(long), long) // already too long: left as it is, no suffix
assert.ok(productTitle("x".repeat(40)).length + " | KeenCares".length <= 70)

// double spaces from imported names are collapsed (live: "Nicorette Freshmint 4mg Gum  105 pieces")
assert.equal(tidyName("Gum  105   pieces "), "Gum 105 pieces")
assert.equal(productTitle("Nicorette Freshmint 4mg Gum  105 pieces"), "Nicorette Freshmint 4mg Gum 105 pieces Price in Bangladesh")

// a long name loses its "(...)" aside so the price phrase can still fit, but keeps a pack size
assert.equal(shortName("Dove Intense Repair Shampoo (Keratin Actives, Vegan Formula)", 40), "Dove Intense Repair Shampoo")
assert.equal(shortName("Selsun Blue Anti-Dandruff Shampoo (200 ml)", 20), "Selsun Blue Anti-Dandruff Shampoo (200 ml)")
assert.equal(productTitle("Dove Repair Shampoo (Keratin Actives, Vegan Formula)"), "Dove Repair Shampoo Price in Bangladesh")
const noAside = "Pantene Pro-V Oil Replacement Moisture Renewal Nourishing Leave On Cream"
assert.equal(productTitle(noAside), noAside) // nothing to drop: unchanged, never cut mid-name
assert.equal(shortName("(x)", 1), "(x)") // would leave nothing useful: as it was

// writer's scaffolding stays out of a snippet
assert.equal(cleanSnippet("Product Description: A gentle baby lotion. Focus Keywords: baby lotion BD"), "A gentle baby lotion.")
assert.equal(cleanSnippet("· kodomo baby lotion Bangladesh gentle care"), "kodomo baby lotion Bangladesh gentle care")
assert.equal(cleanSnippet("Soothes dry skin. Many people search for: dry skin cream"), "Soothes dry skin.")
assert.equal(cleanSnippet(null), "")
assert.equal(cleanSnippet("A plain, fine description."), "A plain, fine description.")
// the real leftovers seen on the live shop (Search Console showed them as the description under the result)
assert.equal(
  cleanSnippet("Title Nicorette Freshmint 4mg Gum \u2013 Quit Smoking Aid, Craving Relief | Keencares Nicorette Freshmint 4mg Gum offers powerful craving relief."),
  "Nicorette Freshmint 4mg Gum offers powerful craving relief.",
)
assert.equal(cleanSnippet("Full SEO Package Focus Keywords: a, b, c"), "")
assert.equal(cleanSnippet("Gentle cream. Specifications Attribute Details Size 50 g"), "Gentle cream.")
assert.equal(cleanSnippet("Titles of the series are fine. A normal sentence."), "Titles of the series are fine. A normal sentence.") // only a leading "Title ... | Keencares" goes

// the description under a result: price, original, cash on delivery, then the owner's words; 155 characters at most
const d = productDescription("Nicorette Freshmint 4mg Gum", "Title Nicorette Freshmint 4mg Gum | Keencares Nicorette Freshmint 4mg Gum offers powerful craving relief for heavy smokers looking to quit.", "\u09f33,090")
assert.ok(d.startsWith("\u09f33,090 \u00b7 Original \u00b7 Cash on delivery. Nicorette Freshmint"))
assert.ok(d.length <= 155, "too long: " + d.length)
assert.ok(!/Title|Keencares/.test(d))
assert.equal(productDescription("Osteomax Plus", "", null), "Original \u00b7 Cash on delivery. Osteomax Plus: original, imported. Delivery all over Bangladesh.")
assert.ok(productDescription("X", "word ".repeat(80), "\u09f31").length <= 155)

// Bangla slugs are encoded once (a raw slug and an encoded one give the same address)
assert.equal(sitemapSlug("কোলাজেন"), "%E0%A6%95%E0%A7%8B%E0%A6%B2%E0%A6%BE%E0%A6%9C%E0%A7%87%E0%A6%A8")
assert.equal(sitemapSlug(sitemapSlug("কোলাজেন")), sitemapSlug("কোলাজেন"))
assert.equal(sitemapSlug("plain-slug"), "plain-slug")

// a product with no name worth showing stays out of the sitemap
for (const t of ["", " ", "-", "123", "Untitled", "Copy of Olay Cream", "Test product 2", null, undefined]) assert.equal(hasRealName(t), false, String(t))
for (const t of ["NOW Zinc", "কোলাজেন", "Glucolab 50 Test Strip", "Test Strips Accu-Chek", "ORS"]) assert.equal(hasRealName(t), true, t)

console.log("seo: all checks passed")
