import assert from "node:assert/strict"
import { fbCookies } from "./fb-cookies.ts"

const now = 1766200000000
// nothing yet: a new _fbp, no _fbc
let r = fbCookies({ now, random: "123456789012" })
assert.equal(r.fbp, `fb.1.${now}.1234567890`)
assert.equal(r.fbc, undefined)
assert.deepEqual(r.set, { _fbp: r.fbp })
// an ad click: _fbc from fbclid, the existing _fbp kept and not written again
r = fbCookies({ fbp: "fb.1.1700000000000.42", url: "https://keencares.com/products/x?fbclid=AbC-1_x", now, random: "9" })
assert.equal(r.fbp, "fb.1.1700000000000.42")
assert.equal(r.fbc, `fb.1.${now}.AbC-1_x`)
assert.deepEqual(r.set, { _fbc: r.fbc })
// the same click seen again keeps its first time
r = fbCookies({ fbp: "fb.1.1700000000000.42", fbc: "fb.1.1700000000001.AbC-1_x", url: "https://keencares.com/?fbclid=AbC-1_x", now, random: "9" })
assert.equal(r.fbc, "fb.1.1700000000001.AbC-1_x")
assert.deepEqual(r.set, {})
// a damaged cookie is replaced, never forwarded
r = fbCookies({ fbp: "<script>", fbc: "nonsense", now, random: "77" })
assert.equal(r.fbp, `fb.1.${now}.77`)
assert.equal(r.fbc, undefined)
console.log("fb-cookies: ok")

import { gaClientId, gaSessionId } from "./fb-cookies.ts"
assert.equal(gaClientId("GA1.1.1234567890.1766200000"), "1234567890.1766200000")
assert.equal(gaClientId("junk"), undefined)
assert.equal(gaSessionId("GS1.1.1766200000.3.1.1766200100.0.0.0"), "1766200000")
assert.equal(gaSessionId("GS2.1.s1766200000$o3$g1$t1766200100$j60$l0$h0"), "1766200000")
assert.equal(gaSessionId(undefined), undefined)
console.log("ga cookies: ok")
