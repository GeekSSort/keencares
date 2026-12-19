import assert from "node:assert/strict"
import { cleanRecording, statsUrl } from "./stats-url.ts"

assert.equal(statsUrl("/order/order_01JABCDEF/confirmed"), "/order/confirmed")
assert.equal(statsUrl("https://keencares.com/confirm/order_01JABCDEF?t=secret.token"), "https://keencares.com/confirm")
assert.equal(statsUrl("/track?order=12&phone=01700000000"), "/track")
assert.equal(statsUrl("/lp/winter?utm_source=facebook&utm_campaign=eid&fbclid=abc&t=x"), "/lp/winter?utm_source=facebook&utm_campaign=eid&fbclid=abc")
assert.equal(statsUrl("/products/dhea-25"), "/products/dhea-25")
assert.equal(statsUrl(""), "")
const id = "order_01JABCDEFGHJKMNPQRSTVWXYZ0"
const sent = JSON.stringify({ url: `https://keencares.com/order/${id}/confirmed`, href: "/track?phone=01700000000&order=6", id, q: "/store?q=zinc", note: "order_id" })
assert.deepEqual(JSON.parse(cleanRecording(sent)), { url: "https://keencares.com/order/confirmed", href: "/track", id: "order", q: "/store?q=zinc", note: "order_id" })
// a big event is sent in pieces, as text inside text: the quotes are escaped and must survive
const piece = JSON.stringify({ value: JSON.stringify({ href: `https://keencares.com/confirm/${id}?t=secret.token` }) })
assert.equal(JSON.parse(JSON.parse(cleanRecording(piece)).value).href, "https://keencares.com/confirm")
console.log("stats-url ok")
