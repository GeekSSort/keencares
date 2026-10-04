// run: node --experimental-strip-types src/lib/util/shelf.check.mts
import assert from "node:assert"
import { shelfFrom } from "./shelf.ts"

const now = Date.UTC(2026, 9, 5)
const day = (n: number) => new Date(now - n * 86_400_000).toISOString()
const p = (id: string, days?: number) => ({ id, metadata: days ? { kc_refill_days: days } : {} })
const got = shelfFrom(
  [
    { status: "completed", created_at: day(111), items: [{ product_id: "d3", quantity: 1 }, { product_id: "old", quantity: 1 }] },
    { status: "completed", created_at: day(10), items: [{ product_id: "hsn", quantity: 2 }, { product_id: "plain", quantity: 1 }] },
    { status: "canceled", created_at: day(1), items: [{ product_id: "d3", quantity: 1 }] },
  ],
  [p("d3", 120), p("hsn", 30), p("plain"), p("old", 30)],
  now
)
// d3: 120 - 111 = 9. hsn: two packs of 30, ten days in = 50. plain has no "lasts about". old ran out 81 days ago: gone.
// The cancelled order of d3 does not restart its countdown.
assert.deepStrictEqual(got.map((s) => [s.product.id, s.daysLeft]), [["d3", 9], ["hsn", 50], ["plain", null]])
assert.strictEqual(shelfFrom([{ status: "completed", created_at: day(200), items: [{ product_id: "d3", quantity: 1 }] }], [p("d3", 120)], now).length, 0)
assert.strictEqual(shelfFrom([{ status: "completed", created_at: day(130), items: [{ product_id: "d3", quantity: 1 }] }], [p("d3", 120)], now)[0].daysLeft, 0)
console.log("shelf: ok")
