// run: node --experimental-strip-types src/lib/util/brand-index.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { groupBrands } from "./brand-index.ts"

const b = (title: string, count = 1) => ({ handle: title.toLowerCase().replace(/\W+/g, "-"), title, count })
const g = groupBrands([b("Olay"), b("NOW Foods", 24), b("nivea"), b("Nature's Bounty"), b("21st Century"), b("Johnson's"), b("\u0995\u09cb\u09b2\u09be\u099c\u09c7\u09a8")])

// A to Z, case ignored, with "#" (digits, Bangla) last
assert.deepEqual(g.map((x) => x.letter), ["J", "N", "O", "#"])
// inside a letter: alphabetical without regard to case ("Nature's Bounty", "nivea", "NOW Foods")
assert.deepEqual(g[1].brands.map((x) => x.title), ["Nature's Bounty", "nivea", "NOW Foods"])
assert.deepEqual(g[3].brands.map((x) => x.title), ["21st Century", "\u0995\u09cb\u09b2\u09be\u099c\u09c7\u09a8"])
assert.equal(g[1].brands[2].count, 24) // counts travel with the brand
assert.deepEqual(groupBrands([]), [])

console.log("brand-index: all checks passed")
