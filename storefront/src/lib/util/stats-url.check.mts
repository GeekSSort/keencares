import assert from "node:assert/strict"
import { statsUrl } from "./stats-url.ts"

assert.equal(statsUrl("/order/order_01JABCDEF/confirmed"), "/order/confirmed")
assert.equal(statsUrl("https://keencares.com/confirm/order_01JABCDEF?t=secret.token"), "https://keencares.com/confirm")
assert.equal(statsUrl("/track?order=12&phone=01700000000"), "/track")
assert.equal(statsUrl("/lp/winter?utm_source=facebook&utm_campaign=eid&fbclid=abc&t=x"), "/lp/winter?utm_source=facebook&utm_campaign=eid&fbclid=abc")
assert.equal(statsUrl("/products/dhea-25"), "/products/dhea-25")
assert.equal(statsUrl(""), "")
console.log("stats-url ok")
