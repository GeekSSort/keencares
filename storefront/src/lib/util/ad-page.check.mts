// Run: node --experimental-strip-types src/lib/util/ad-page.check.mts
import assert from "node:assert/strict"
import { bnDigits, deliveryFor, packDeal, packLine, textParts, videoEmbed } from "./ad-page.ts"

// a pack is charged exactly the price typed: one line, or two a taka apart; never above the normal price
assert.deepEqual(packDeal({ qty: 2, price: 1190, label: null }, 650), [{ qty: 2, each: 595 }])
assert.deepEqual(packDeal({ qty: 3, price: 2450, label: null }, 930), [{ qty: 2, each: 817 }, { qty: 1, each: 816 }])
assert.deepEqual(packDeal({ qty: 3, price: 1000, label: null }, 400), [{ qty: 1, each: 334 }, { qty: 2, each: 333 }])
assert.equal(packDeal({ qty: 2, price: 1400, label: null }, 650), null)
assert.equal(packDeal({ qty: 2, price: 1300, label: null }, 650), null)
assert.equal(packDeal({ qty: 1, price: null, label: null }, 650), null)

// what a pack shows
assert.deepEqual(packLine({ qty: 2, price: 1190, label: null }, 650, 650), { each: 595, total: 1190, was: 1300, save: 110 })
assert.deepEqual(packLine({ qty: 1, price: null, label: null }, 650, 650), { each: 650, total: 650, was: null, save: 0 })
assert.deepEqual(packLine({ qty: 3, price: 2450, label: null }, 930, 930), { each: 817, total: 2450, was: 2790, save: 340 })
// a running sale: the crossed-out price is the one before the sale
assert.deepEqual(packLine({ qty: 2, price: null, label: null }, 600, 700), { each: 600, total: 1200, was: 1400, save: 200 })

assert.equal(bnDigits("1-2 দিন"), "১-২ দিন")

// a block's text: lines are paragraphs, "-" lines together are one list
assert.deepEqual(textParts("Dry skin in winter?\n\n- Soft all day\n• No sticky feel\nMade in Japan\n- One more"), [
  { kind: "p", text: "Dry skin in winter?" },
  { kind: "list", items: ["Soft all day", "No sticky feel"] },
  { kind: "p", text: "Made in Japan" },
  { kind: "list", items: ["One more"] },
])
assert.deepEqual(textParts(""), [])

// delivery
const rules = { insideFee: 70, outsideFee: 130, freeOver: 3000 }
const inside = (d: string) => d === "Dhaka City"
assert.equal(deliveryFor("", 500, rules, inside), null)
assert.equal(deliveryFor("Dhaka City", 500, rules, inside), 70)
assert.equal(deliveryFor("Sylhet", 500, rules, inside), 130)
assert.equal(deliveryFor("Sylhet", 3000, rules, inside), 0)
assert.equal(deliveryFor("Sylhet", 5000, { ...rules, freeOver: 0 }, inside), 130)

// video links
assert.equal((videoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10") as any).id, "dQw4w9WgXcQ")
assert.equal((videoEmbed("https://youtu.be/dQw4w9WgXcQ?si=abc") as any).id, "dQw4w9WgXcQ")
assert.equal((videoEmbed("https://youtube.com/shorts/dQw4w9WgXcQ") as any).id, "dQw4w9WgXcQ")
assert.equal(videoEmbed("https://www.facebook.com/keencares/videos/123/")?.kind, "facebook")
assert.equal(videoEmbed("https://example.com/video.mp4"), null)
assert.equal(videoEmbed("not a link"), null)
assert.equal(videoEmbed(null), null)
console.log("ad-page ok")
