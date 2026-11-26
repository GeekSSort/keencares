// Run: node --experimental-strip-types src/lib/util/timing.check.mts
// timed() and stopwatch() write nothing unless KC_TIMING=1 is set when the module loads, and hand the result back untouched either way.
import assert from "node:assert/strict"

const lines: string[] = []
const real = console.info
console.info = (...a: unknown[]) => void lines.push(a.join(" "))

// off (the default)
delete process.env.KC_TIMING
const off = await import("./timing.ts?off")
assert.equal(await off.timed("a call", Promise.resolve(42)), 42)
off.stopwatch("home")("done")
assert.equal(lines.length, 0, "nothing is logged when KC_TIMING is not set")

// on
process.env.KC_TIMING = "1"
const on = await import("./timing.ts?on")
assert.equal(await on.timed("a call", new Promise((r) => setTimeout(() => r("ok"), 30))), "ok")
on.stopwatch("home")("data ready")
console.info = real
assert.equal(lines.length, 2)
assert.match(lines[0], /^\[timing\] a call \d+ ms$/)
assert.match(lines[1], /^\[timing\] home data ready at \d+ ms$/)
// a rejected call is still reported and still rejects
lines.length = 0
console.info = (...a: unknown[]) => void lines.push(a.join(" "))
await assert.rejects(on.timed("failing call", Promise.reject(new Error("boom"))), /boom/)
console.info = real
assert.equal(lines.length, 1)
console.log("timing.check: ok")
