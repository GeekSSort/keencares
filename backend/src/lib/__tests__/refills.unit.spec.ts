import { cameBack, customerRows, lastContacts, openFollowUps, refillRows, stoppedPhones } from "../refills"

const NOW = +new Date("2026-10-05T06:00:00Z")
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString()
const order = (id: string, days: number, phone: string, items: [string, number][], extra: any = {}) => ({
  id, display_id: Number(id.replace(/\D/g, "")) || 1, created_at: ago(days), status: "pending", total: 1000,
  metadata: extra.metadata || {}, shipping_address: { first_name: extra.name || "Nusrat", last_name: "", phone },
  items: items.map(([product_id, quantity]) => ({ product_id, quantity })), ...(extra.status ? { status: extra.status } : {}),
})
const lasts = new Map([["vitd", 30], ["calcium", 60]])

describe("refillRows", () => {
  it("counts down from the order: 30 days a pack, bought 25 days ago, 5 left", () => {
    const [r] = refillRows([order("o1", 25, "01700000111", [["vitd", 1]])], lasts, NOW)
    expect(r).toMatchObject({ phone: "01700000111", product_id: "vitd", order_id: "o1", days_left: 5, times: 1 })
  })
  it("two packs last twice as long", () => {
    expect(refillRows([order("o1", 25, "01700000111", [["vitd", 2]])], lasts, NOW)[0].days_left).toBe(35)
  })
  it("goes negative once it has run out, and is dropped 45 days after that", () => {
    expect(refillRows([order("o1", 40, "01700000111", [["vitd", 1]])], lasts, NOW)[0].days_left).toBe(-10)
    expect(refillRows([order("o1", 80, "01700000111", [["vitd", 1]])], lasts, NOW)).toEqual([])
  })
  it("uses the newest order, whichever way the number was written, and counts how often it was bought", () => {
    const rows = refillRows([order("o1", 70, "+8801700000111", [["vitd", 1]]), order("o2", 3, "01700000111", [["vitd", 1]], { metadata: { kc_channel: "counter" } })], lasts, NOW)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ order_id: "o2", days_left: 27, times: 2, counter: true })
  })
  it("leaves out cancelled orders, sales with no number and products with no 'lasts about'", () => {
    expect(refillRows([
      order("o1", 25, "01700000111", [["vitd", 1]], { status: "canceled" }),
      order("o2", 25, "", [["vitd", 1]]),
      order("o3", 25, "01700000222", [["soap", 1]]),
    ], lasts, NOW)).toEqual([])
  })
  it("lists the one running out soonest first, and says who agreed to SMS", () => {
    const rows = refillRows([order("o1", 10, "01700000111", [["calcium", 1]]), order("o2", 28, "01700000222", [["vitd", 1]], { metadata: { kc_sms_ok: true } })], lasts, NOW)
    expect(rows.map((r) => [r.phone, r.days_left, r.sms_ok])).toEqual([["01700000222", 2, true], ["01700000111", 50, false]])
  })
})

describe("customerRows", () => {
  it("adds up a number's orders across the website and the counter", () => {
    const [c] = customerRows([order("o1", 70, "8801700000111", [["vitd", 1]]), order("o2", 3, "01700000111", [["vitd", 1]], { metadata: { kc_channel: "counter" } }), order("o3", 1, "01700000111", [["vitd", 1]], { status: "canceled" })])
    expect(c).toMatchObject({ phone: "01700000111", orders: 2, spent: 2000, counter: 1, website: 1, last_at: ago(3), first_at: ago(70) })
  })
})

describe("stoppedPhones", () => {
  it("follows the newest stop or resume", () => {
    const stopped = stoppedPhones([
      { phone: "01700000111", how: "stop", created_at: ago(9) }, { phone: "01700000111", how: "resume", created_at: ago(2) },
      { phone: "01700000222", how: "stop", created_at: ago(1) }, { phone: "01700000222", how: "note", created_at: ago(0) },
    ])
    expect([...stopped]).toEqual(["01700000222"])
  })
})

describe("cameBack", () => {
  const reminder = { phone: "01700000111", product_id: "vitd", order_id: "o1", how: "sms", created_at: ago(20) }
  it("counts a reminder as worked when the same product is bought again within 30 days", () => {
    const orders = [order("o1", 50, "01700000111", [["vitd", 1]]), order("o2", 15, "01700000111", [["vitd", 1]])]
    expect(cameBack([reminder, { ...reminder, how: "call", created_at: ago(18) }], orders, NOW)).toEqual({ reminded: 1, returned: 1 })
  })
  it("does not count another product, an earlier order, or a note", () => {
    const orders = [order("o1", 50, "01700000111", [["vitd", 1]]), order("o2", 15, "01700000111", [["calcium", 1]])]
    expect(cameBack([reminder, { ...reminder, how: "note" }], orders, NOW)).toEqual({ reminded: 1, returned: 0 })
  })
})

describe("lastContacts and openFollowUps", () => {
  const row = (how: string, days: number, extra: any = {}) => ({ phone: "01700000111", how, created_at: ago(days), ...extra })
  it("last contact is the newest call, SMS or WhatsApp; notes do not count", () => {
    expect(lastContacts([row("call", 9), row("sms", 3), row("note", 1)]).get("01700000111")).toMatchObject({ how: "sms", at: ago(3) })
  })
  it("a follow-up stays open until cleared, replaced, or a call after it", () => {
    expect(openFollowUps([row("followup", 5, { due_on: "2026-10-09" })]).get("01700000111")?.due_on).toBe("2026-10-09")
    expect(openFollowUps([row("followup", 5, { due_on: "2026-10-09" }), row("followup", 4, { due_on: "2026-10-12" })]).get("01700000111")?.due_on).toBe("2026-10-12")
    expect(openFollowUps([row("followup", 5, { due_on: "2026-10-09" }), row("followup", 4)]).size).toBe(0)
    expect(openFollowUps([row("followup", 5, { due_on: "2026-10-09" }), row("call", 2)]).size).toBe(0)
    expect(openFollowUps([row("followup", 5, { due_on: "2026-10-09" }), row("note", 2)]).size).toBe(1)
  })
})
describe("customerRows pieces", () => {
  it("adds up the quantity across orders", () => {
    expect(customerRows([order("o1", 5, "01700000111", [["vitd", 2], ["calcium", 1]]), order("o2", 2, "01700000111", [["vitd", 3]])], NOW)[0].pieces).toBe(6)
  })
  it("counts orders per 30 days, oldest period first", () => {
    expect(customerRows([order("o1", 100, "01700000111", [["vitd", 1]]), order("o2", 5, "01700000111", [["vitd", 1]]), order("o3", 2, "01700000111", [["vitd", 1]])], NOW)[0].trend).toEqual([0, 0, 1, 0, 0, 2])
  })
})
