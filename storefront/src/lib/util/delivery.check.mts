// Run: node --experimental-strip-types src/lib/util/delivery.check.mts
import assert from "node:assert/strict"
import { mergeDelivery } from "./delivery.ts"

const base = { insideFee: 70, outsideFee: 130, freeOver: 3000 }
assert.deepEqual(mergeDelivery(undefined, base), base)
assert.deepEqual(mergeDelivery({}, base), base)
// the shop could not read the options: nothing odd gets printed
assert.deepEqual(mergeDelivery({ inside_fee: "80", outside_fee: -1, free_over: NaN }, base), base)
assert.deepEqual(mergeDelivery({ inside_fee: 80, outside_fee: 150, free_over: 0 }, base), { insideFee: 80, outsideFee: 150, freeOver: 0 })
// a free charge is a real charge
assert.equal(mergeDelivery({ inside_fee: 0 }, base).insideFee, 0)
console.log("delivery ok")
