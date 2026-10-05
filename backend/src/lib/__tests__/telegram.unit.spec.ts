import { TG, tellOwner } from "../telegram"

const quiet = { yesterday: { total: 0, orders: 0 }, to_confirm: 0, to_ship: 0, tickets: 0, out: 0, expired: 0, expiring: 0, cod_due: 0, customer_due: 0, supplier_due: 0 }
// what the owner reads: the text without Telegram's tags
const read = (m: string) => m.replace(/<[^>]+>/g, "")

describe("the owner's Telegram texts", () => {
  it("a new order says how much, who, where and how it is paid", () => {
    const m = TG.order({ no: 312, total: 2620, cod: true, name: "Nusrat Jahan", place: "Dhaka", items: 1 })
    expect(read(m)).toContain("New order #312")
    expect(read(m)).toContain("৳2,620  ·  Cash on delivery")
    expect(read(m)).toContain("Nusrat Jahan, Dhaka")
    expect(read(m)).toContain("1 item")
  })
  it("what a customer typed cannot break the message or add tags to it", () => {
    const m = TG.ticket({ number: "KC-T1", name: "A <b>& B", phone: "01700000000", topic: "Delivery", message: "<script>alert(1)</script>" })
    expect(m).toContain("A &lt;b&gt;&amp; B")
    expect(m).toContain("&lt;script&gt;")
    expect(m).not.toContain("<script>")
  })
  it("the morning summary lists only what needs doing", () => {
    const t = read(TG.morning({ ...quiet, yesterday: { total: 131769.25, orders: 84 }, to_confirm: 3, out: 5, customer_due: 295 }))
    expect(t).toContain("Yesterday:  ৳1,31,769.25  from 84 orders")
    expect(t).toContain("3 orders to confirm")
    expect(t).toContain("5 products out of stock")
    expect(t).toContain("Customers owe you:  ৳295")
    expect(t).not.toMatch(/expired|suppliers|to send/)
  })
  it("a quiet morning says so", () => {
    expect(read(TG.morning(quiet))).toContain("Nothing is waiting.")
  })
  it("the closing says whether the cash matched", () => {
    expect(read(TG.dayClosed({ sales: 5000, orders: 1, profit: 900, diff: 0 }))).toContain("matched")
    expect(read(TG.dayClosed({ sales: 5000, orders: 2, profit: 900, diff: -50 }))).toContain("৳50 short")
  })
  it("sends nothing, and does not throw, when no bot is set up", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN
    await expect(tellOwner("hello")).resolves.toBe(false)
  })
})
