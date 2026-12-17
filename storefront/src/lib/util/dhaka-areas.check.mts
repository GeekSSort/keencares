// node --experimental-strip-types src/lib/util/dhaka-areas.check.mts
import assert from "node:assert/strict"
import { dhakaAreaIn } from "./dhaka-areas.ts"

assert.equal(dhakaAreaIn("Dhanmondi 27"), "dhanmondi")
assert.equal(dhakaAreaIn("mirpur-10"), "mirpur 10")
assert.equal(dhakaAreaIn("Mirpur10"), "mirpur 10")
assert.equal(dhakaAreaIn("মিরপুর ১০"), "mirpur 10")
assert.equal(dhakaAreaIn("বসুন্ধরা আর/এ"), "বসুন্ধরা")
assert.equal(dhakaAreaIn("Merul Badda, DIT road"), "merul badda")
assert.equal(dhakaAreaIn("House 4, Road 2, Uttara"), "uttara")
// places that also exist outside the city are never enough on their own
assert.equal(dhakaAreaIn("Mirpur"), null) // Kushtia
assert.equal(dhakaAreaIn("Mohammadpur"), null) // Magura
assert.equal(dhakaAreaIn("Kotwali"), null)
assert.equal(dhakaAreaIn("Sadar"), null)
assert.equal(dhakaAreaIn("Chawkbazar"), null) // Chattogram
assert.equal(dhakaAreaIn("Cantonment"), null)
assert.equal(dhakaAreaIn("Sector 4"), null)
assert.equal(dhakaAreaIn("New Market"), null)
// whole words: "wari" is not inside "bowari", "ramna" not inside "dramna"
assert.equal(dhakaAreaIn("Bowaria bazar"), null)
assert.equal(dhakaAreaIn(""), null)
assert.equal(dhakaAreaIn(undefined), null)
console.log("dhaka-areas: ok")
