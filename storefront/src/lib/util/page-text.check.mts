// run: node --experimental-strip-types src/lib/util/page-text.check.mts
import assert from "node:assert"
import { fill, pick } from "./page-text.ts"

assert.strictEqual(pick({ en: "Hello", bn: "হ্যালো" }, "en"), "Hello")
assert.strictEqual(pick({ en: "Hello", bn: "হ্যালো" }, "bn"), "হ্যালো")
// the other language stands in; both empty means "use the standard wording"
assert.strictEqual(pick({ en: "Hello", bn: "" }, "bn"), "Hello")
assert.strictEqual(pick({ en: "", bn: "হ্যালো" }, "en"), "হ্যালো")
assert.strictEqual(pick({ en: "", bn: "" }, "en"), "")
assert.strictEqual(pick(undefined, "bn"), "")

assert.strictEqual(fill("Tell us within {request_days} days, send back within {return_days}", { request_days: 5, return_days: 7 }), "Tell us within 5 days, send back within 7")
assert.strictEqual(fill("Dhaka delivery {dhaka}", { dhaka: "26-27 Nov" }), "Dhaka delivery 26-27 Nov")
// an unknown name is left as typed
assert.strictEqual(fill("Open {hours} {oops}", { hours: "9 AM" }), "Open 9 AM {oops}")
console.log("page-text: ok")
