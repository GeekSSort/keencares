// run: node --experimental-strip-types src/lib/util/old-price.check.mts
import assert from "node:assert"
import { believableWas, MAX_BELIEVABLE_OFF } from "./old-price.ts"

// the live case: ৳590 with an old price of ৳6,400 is 91% off, a data mistake
assert.strictEqual(believableWas(6400, 590), null)
// ordinary sales stay
assert.strictEqual(believableWas(820, 590), 820)
assert.strictEqual(believableWas(1000, 250), 1000) // 75%
// exactly the limit is still shown, just over it is not
assert.strictEqual(believableWas(1000, 1000 - MAX_BELIEVABLE_OFF * 10), 1000)
assert.strictEqual(believableWas(1000, 199), null)
// no old price, not higher, or nothing to compare
assert.strictEqual(believableWas(590, 590), null)
assert.strictEqual(believableWas(500, 590), null)
assert.strictEqual(believableWas(0, 590), null)
assert.strictEqual(believableWas(undefined, 590), null)
assert.strictEqual(believableWas(820, 0), null)
console.log("old-price ok")
