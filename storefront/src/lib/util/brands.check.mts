// node --experimental-strip-types src/lib/util/brands.check.mts
import assert from "node:assert/strict"
import { brandsOf } from "./brands.ts"

const p = (handle: string, title = handle.toUpperCase()) => ({ collection: { handle, title } })

// a brand whose only product comes long after the twelfth is still listed; the biggest brand is first, ties go by name
const many = [...Array(12).fill(p("now")), p("olay"), p("boots"), p("garnier"), p("garnier")]
assert.deepEqual(brandsOf(many).map((b) => b.handle), ["now", "garnier", "boots", "olay"])
assert.deepEqual(brandsOf([{ collection: null }, {}, { collection: { handle: "x", title: null } }]), [])
assert.deepEqual(brandsOf([]), [])
console.log("brands ok")
