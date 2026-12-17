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

// ---- hasOnlyDelivery / estimatedTotal ----
import { hasOnlyDelivery, estimatedTotal, deliveryIsFree, freeDeliveryBase } from "./delivery.ts"
assert.equal(hasOnlyDelivery(undefined, "so_1"), false)
assert.equal(hasOnlyDelivery([], "so_1"), false)
assert.equal(hasOnlyDelivery([{ shipping_option_id: "so_1" }], "so_1"), true)
assert.equal(hasOnlyDelivery([{ shipping_option_id: "so_2" }], "so_1"), false)
assert.equal(hasOnlyDelivery([{ shipping_option_id: "so_1" }, { shipping_option_id: "so_2" }], "so_1"), false, "two methods: let the server tidy up")
const est = (o: Partial<Parameters<typeof estimatedTotal>[0]>) => estimatedTotal({ total: 1000, taxTotal: 0, methods: [], optionId: "so_1", amount: 70, ...o })
assert.equal(est({}), 1070, "no method yet: add the charge")
assert.equal(est({ methods: [{ shipping_option_id: "so_1", total: 70 }], total: 1070 }), 1070, "already on the bag: as it is")
assert.equal(est({ methods: [{ shipping_option_id: "so_2", total: 130 }], total: 1130 }), 1070, "swap 130 for 70")
assert.equal(est({ methods: [{ shipping_option_id: "so_2" }] }), null, "the old charge is not known")
assert.equal(est({ methods: [{ shipping_option_id: "so_2", total: 130 }, { shipping_option_id: "so_3", total: 10 }] }), null)
assert.equal(est({ taxTotal: 15 }), null, "tax may sit on the charge")
assert.equal(est({ amount: 0 }), 1000, "free delivery")
assert.equal(est({ amount: null }), null)
assert.equal(est({ optionId: null }), null)
// free delivery is decided the way the checkout decides it (item_total >= free_over), F-09
const bag = (item_total: number | null, price = 0, qty = 1) => ({ item_total, items: [{ unit_price: price, quantity: qty }] })
assert.equal(freeDeliveryBase(bag(5140)), 5140)
assert.equal(freeDeliveryBase(bag(null, 300, 2)), 600, "no totals: shelf price times quantity")
assert.equal(deliveryIsFree(bag(5140), 3000), true)
assert.equal(deliveryIsFree(bag(3000), 3000), true, "exactly the amount is free (gte)")
assert.equal(deliveryIsFree(bag(2999), 3000), false)
assert.equal(deliveryIsFree(bag(5140), 0), false, "0 = the shop has no free delivery")
assert.equal(deliveryIsFree({ item_total: 0, items: [] }, 3000), false, "empty bag")
assert.equal(deliveryIsFree(null, 3000), false)
console.log("delivery estimate ok")
