// run: node --experimental-strip-types src/lib/util/courier.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { courierName } from "./courier.ts"

// the customer is never told a CarryBee parcel is with another courier
assert.equal(courierName("carrybee"), "CarryBee")
assert.equal(courierName("pathao"), "Pathao")
assert.equal(courierName("steadfast"), "Steadfast")
assert.equal(courierName("RedX"), "RedX") // typed by staff for a hand-delivered parcel
assert.equal(courierName("manual", "our courier"), "our courier")
assert.equal(courierName(undefined, "our courier"), "our courier")
console.log("courier name checks passed")
