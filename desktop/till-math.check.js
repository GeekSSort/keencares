// run: node till-math.check.js
const assert = require("node:assert")
const { totals, taka } = require("./till-math")

const two = [{ price: 450, quantity: 1, tax_rate: 15 }, { price: 190, quantity: 2, tax_rate: 15 }]
// no tax: items less the discount
assert.deepStrictEqual(totals(two, 30, { on: false }), { items: 830, discount: 30, tax: 0, payable: 800 })
// tax inside the prices: the customer pays the same; the tax is the part inside (800 x 15 / 115)
assert.deepStrictEqual(totals(two, 30, { on: true, included: true }), { items: 830, discount: 30, tax: 104.35, payable: 800 })
// tax on top: 15% of the discounted 800 is added
assert.deepStrictEqual(totals(two, 30, { on: true, included: false }), { items: 830, discount: 30, tax: 120, payable: 920 })
// a product with its own rate (0 = exempt) is taxed at that rate
assert.strictEqual(totals([{ price: 100, quantity: 1, tax_rate: 0 }, { price: 100, quantity: 1, tax_rate: 15 }], 0, { on: true, included: false }).payable, 215)
// a discount is whole taka and never more than the sale
assert.strictEqual(totals(two, 99999, { on: false }).payable, 0)
assert.strictEqual(totals(two, 10.9, { on: false }).discount, 10)
assert.strictEqual(taka(102640), "৳1,02,640")
assert.strictEqual(taka(544.05), "৳544.05")
console.log("till-math: ok")
