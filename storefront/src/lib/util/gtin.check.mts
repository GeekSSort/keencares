// run: node --experimental-strip-types src/lib/util/gtin.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { gtinOf } from "./gtin.ts"

// well-known valid codes: EAN-13, UPC-A, EAN-8, GTIN-14
assert.equal(gtinOf("4006381333931"), "4006381333931")
assert.equal(gtinOf("036000291452"), "036000291452")
assert.equal(gtinOf("96385074"), "96385074")
assert.equal(gtinOf("40063813339318"), undefined) // 14 digits with a wrong check digit
// spaces and dashes are ignored
assert.equal(gtinOf("4006 3813 33931"), "4006381333931")
assert.equal(gtinOf("036000-291452"), "036000291452")
// a wrong check digit is not a GTIN
assert.equal(gtinOf("4006381333932"), undefined)
// the shop's own 12-digit codes start with 20: never a product's GTIN, even with a correct check digit
const own = "20000000000"
const check = (10 - ([...own].reverse().reduce((s, c, i) => s + Number(c) * (i % 2 === 0 ? 3 : 1), 0) % 10)) % 10
assert.equal(gtinOf(own + check), undefined)
// junk
for (const bad of ["", "abc", "12345", "0000000000000", null, undefined]) assert.equal(gtinOf(bad as string), undefined)
// the first usable candidate wins (barcode, then ean, then upc)
assert.equal(gtinOf("200000000012", null, "036000291452"), "036000291452")

console.log("gtin: all checks passed")
