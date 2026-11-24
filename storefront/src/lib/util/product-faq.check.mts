// run: node --experimental-strip-types src/lib/util/product-faq.check.mts
import assert from "node:assert"
import { customFaq, productFaq } from "./product-faq.ts"

const site = {
  delivery: { insideFee: 70, outsideFee: 130, freeOver: 3000, insideDays: [1, 2] as [number, number], outsideDays: [5, 7] as [number, number] },
  returns: { requestDays: 5, returnDays: 7, damagedHours: 48, refundBusinessDays: 10 },
}
const base = { title: "NOW Zinc 50 mg", t: (en: string) => en, site, days: (r: [number, number]) => `${r[0]}-${r[1]} days` }

// a bare product: the standard answers only, filled with the shop's own numbers
const plain = productFaq({ ...base, meta: {} })
assert.deepStrictEqual(plain.map((x) => x.q), [
  "Is NOW Zinc 50 mg original?",
  "Can I pay cash on delivery for NOW Zinc 50 mg?",
  "How long does delivery take?",
  "Can I return or replace it?",
  "Do you deliver all over Bangladesh?",
])
// every question has a topic; delivery and returns answers point at their policy page
assert.deepStrictEqual(plain.map((x) => x.topic), ["product", "delivery", "delivery", "returns", "delivery"])
assert.deepStrictEqual(plain.map((x) => x.link), [undefined, undefined, "delivery", "returns", "delivery"])
assert.match(plain[2].a, /1-2 days.*৳70.*5-7 days.*৳130.*free on orders over ৳3,000/)
assert.match(plain[3].a, /48 hours.*7 days.*10 working days/)

// with facts: price, use, expiry, lasts, warnings add their questions; a free-delivery threshold of 0 is not mentioned
const rich = productFaq({
  ...base, price: "৳2,950", mrp: "৳3,200", expiry: "March 2028",
  site: { ...site, delivery: { ...site.delivery, freeOver: 0 } },
  meta: { kc_how_to_use: "Take one tablet daily with food.", kc_refill_days: "60", kc_warnings: "Keep away from children." },
})
assert.ok(rich.some((x) => /price of NOW Zinc/.test(x.q) && /৳2,950 \(MRP ৳3,200\)/.test(x.a)))
assert.ok(rich.some((x) => /How do I use/.test(x.q) && x.a === "Take one tablet daily with food."))
assert.ok(rich.some((x) => /expiry date/.test(x.q) && /March 2028/.test(x.a)))
assert.ok(rich.some((x) => /How long does one pack last/.test(x.q) && /60 days/.test(x.a)))
assert.ok(rich.some((x) => /warnings/.test(x.q)))
assert.ok(!/free on orders/.test(rich.find((x) => /delivery take/.test(x.q))!.a))

// the owner's questions come first, empty or broken ones are ignored, a JSON string works
const own = productFaq({ ...base, meta: { kc_faq: [{ q: "Is it vegan?", a: "Yes." }, { q: "", a: "no question" }, { q: "no answer", a: " " }, "junk", null] } })
assert.deepStrictEqual(own[0], { q: "Is it vegan?", a: "Yes.", topic: "product" })
assert.strictEqual(own.length, plain.length + 1)
assert.deepStrictEqual(customFaq({ kc_faq: JSON.stringify([{ q: "Q", a: "A" }]) }), [{ q: "Q", a: "A" }])
assert.deepStrictEqual(customFaq({ kc_faq: "not json" }), [])
assert.strictEqual(customFaq({ kc_faq: Array.from({ length: 20 }, (_, i) => ({ q: `q${i}`, a: "a" })) }).length, 10)

// a standard question is left out when the owner already asked about it
const dup = productFaq({ ...base, meta: { kc_faq: [{ q: "Is this product authentic?", a: "Yes, 100% authentic." }, { q: "Delivery time?", a: "1-2 days." }] } })
assert.ok(!dup.some((x) => /original\?$/.test(x.q)), "no second 'original' question")
assert.ok(!dup.some((x) => /How long does delivery take/.test(x.q)), "no second delivery question")
assert.ok(dup.some((x) => /cash on delivery/i.test(x.q)), "other standard questions stay")

// a long product name is replaced by "this product" in the questions
const longName = productFaq({ ...base, title: "NOW Foods Magnesium Glycinate Supplements 180 Veg Capsules Extra Strength", meta: {} })
assert.strictEqual(longName[0].q, "Is this product original?")
assert.strictEqual(plain[0].q, "Is NOW Zinc 50 mg original?")

// a long how-to is shortened at a word
const long = productFaq({ ...base, meta: { kc_how_to_use: "word ".repeat(200) } }).find((x) => /How do I use/.test(x.q))!
assert.ok(long.a.length <= 425 && long.a.endsWith("…"))
console.log("product-faq: ok")
