// run: node --experimental-strip-types src/lib/util/blog-seo.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { plainSnippet, postDescription, postLanguage, stripBrand } from "./blog-seo.ts"

// the brand tail goes (the title template adds it once)
assert.equal(stripBrand("Creatine \u0996\u09be\u0993\u09af\u09bc\u09be\u09b0 \u09a8\u09bf\u09af\u09bc\u09ae | KeenCares"), "Creatine \u0996\u09be\u0993\u09af\u09bc\u09be\u09b0 \u09a8\u09bf\u09af\u09bc\u09ae")
assert.equal(stripBrand("Vitamin D3 guide - Keencares"), "Vitamin D3 guide")
assert.equal(stripBrand("Vitamin D3 guide"), "Vitamin D3 guide")
assert.equal(stripBrand("KeenCares: how we work"), "KeenCares: how we work") // only a tail

// a description from the text when the editor wrote none
const md = "# A guide to magnesium\n\n![cover](https://x/y.png)\n\nMagnesium helps **muscles** and sleep. See [our range](https://keencares.com/store) for original products you can trust today.\n\n## Dose\n\n- one capsule at night"
assert.equal(plainSnippet(md), "Magnesium helps muscles and sleep. See our range for original products you can trust today.")
assert.equal(plainSnippet(null), "")
assert.equal(plainSnippet("# Only a heading"), "")
const long = "word ".repeat(80)
assert.ok(plainSnippet(long).length <= 155)
assert.ok(plainSnippet(long).endsWith("\u2026"))
// Bangla text is cut at a space too, never in the middle of a word
const bn = "\u0995\u09cd\u09b0\u09bf\u09af\u09bc\u09c7\u099f\u09bf\u09a8 \u0996\u09be\u0993\u09af\u09bc\u09be\u09b0 \u09a8\u09bf\u09af\u09bc\u09ae ".repeat(15)
assert.ok(plainSnippet(bn, 100).length <= 100 && plainSnippet(bn, 100).endsWith("\u2026"))

// the editor's description wins, then the excerpt, then the text
assert.equal(postDescription({ seo_description: "own", excerpt: "ex", content: md }), "own")
assert.equal(postDescription({ seo_description: "", excerpt: "ex", content: md }), "ex")
assert.ok(postDescription({ seo_description: null, excerpt: null, content: md })!.startsWith("Magnesium helps muscles"))
assert.equal(postDescription({ content: "# nothing here" }), undefined)

// language: the editor's choice, or mostly Bangla letters
assert.equal(postLanguage({ lang: "bn", title: "x" }), "bn-BD")
assert.equal(postLanguage({ lang: "en", title: "\u09ad\u09bf\u099f\u09be\u09ae\u09bf\u09a8 \u09a1\u09bf" }), "bn-BD")
assert.equal(postLanguage({ lang: "en", title: "Vitamin D3" }), "en")
assert.equal(postLanguage({ title: "Vitamin D3" }), "en")
// an English article with a Bangla phrase in its title is English; a Bangla one that names products in English is Bangla
assert.equal(postLanguage({ lang: "en", title: "Winter Skin Care in Bangladesh: The Complete Routine (শীতে ত্বকের যত্ন)" }), "en")
assert.equal(postLanguage({ lang: "en", title: "NOW Foods Omega-3 Fish Oil কেন?", content: "ওমেগা-৩ শরীরের জন্য একটি জরুরি ফ্যাটি অ্যাসিড। [দেখুন](https://keencares.com/products/now-foods-omega-3-fish-oil-1000-mg-softgels)" }), "bn-BD")

console.log("blog-seo: all checks passed")
