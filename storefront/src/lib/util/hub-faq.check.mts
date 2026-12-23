// run: node --experimental-strip-types src/lib/util/hub-faq.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { hubFaq, faqPageLd, priceRange } from "./hub-faq.ts"

const site = {
  delivery: { insideFee: 70, outsideFee: 130, freeOver: 5000, insideDays: [1, 2] as [number, number], outsideDays: [5, 7] as [number, number] },
  returns: { requestDays: 5, returnDays: 7, damagedHours: 48, refundBusinessDays: 10 },
}
const t = (en: string, _bn: string) => en
const days = ([a, b]: [number, number]) => `${a}-${b} days`

const f = hubFaq({ name: "NOW Foods", t, site, days, range: { min: "৳450", max: "৳4,590" }, count: 24 })
// every standard answer was found: original, price range, cash on delivery, delivery time, returns, all districts
assert.equal(f.length, 6)
assert.match(f[0].q, /Are the NOW Foods products .* original/)
assert.match(f[1].a, /24 products .* from ৳450 to ৳4,590/)
assert.match(f[2].q, /cash on delivery for NOW Foods/)
// the delivery answer carries the live charges, not a copy
assert.match(f.find((x) => /How long/.test(x.q))!.a, /৳70.*৳130.*free on orders over ৳5,000/s)
// no price question for one product or an unknown range
assert.equal(hubFaq({ name: "Olay", t, site, days, range: null, count: 1 }).length, 5)
// a long name is replaced
assert.match(hubFaq({ name: "A very long category name that goes past forty chars", t, site, days, count: 3 })[0].q, /these products/)
// markup
const ld = faqPageLd(f)
assert.equal(ld.mainEntity.length, 6)
assert.equal(ld.mainEntity[0]["@type"], "Question")
// ranges
assert.deepEqual(priceRange([450, 4590, 0, NaN, 900]), { min: 450, max: 4590 })
assert.equal(priceRange([500, 500]), null)
assert.equal(priceRange([]), null)
console.log("hub-faq: all checks passed")
