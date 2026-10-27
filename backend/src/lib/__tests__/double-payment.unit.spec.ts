import { extraPaid } from "../double-payment"
import { withCartLock } from "../checkout"
import { TG } from "../telegram"

describe("double payment", () => {
  it("finds the paid attempts beyond the first, once each", () => {
    const attempts = [
      { val_id: "v1", status: "VALID" },
      { val_id: "v2", status: "FAILED" }, // a failed try is not money taken
      { val_id: "v3", status: "VALIDATED" }, // paid on a second page
      { val_id: "v3", status: "VALIDATED" }, // the same attempt reported again
      { val_id: "v4", status: "VALID" },
    ]
    expect(extraPaid(attempts).map((a) => a.val_id)).toEqual(["v3", "v4"])
    expect(extraPaid([{ val_id: "v1", status: "VALID" }])).toEqual([])
    expect(extraPaid([])).toEqual([])
  })

  it("runs payment steps for one bag one at a time, and other bags in parallel", async () => {
    const order: string[] = []
    const step = (name: string, ms: number) => async () => { order.push(`${name} start`); await new Promise((r) => setTimeout(r, ms)); order.push(`${name} end`); return name }
    const [a, b, c] = await Promise.all([withCartLock("cart_1", step("a", 30)), withCartLock("cart_1", step("b", 1)), withCartLock("cart_2", step("c", 1))])
    expect([a, b, c]).toEqual(["a", "b", "c"])
    // b waited for a on the same bag; c (another bag) did not wait
    expect(order.indexOf("b start")).toBeGreaterThan(order.indexOf("a end"))
    expect(order.indexOf("c end")).toBeLessThan(order.indexOf("a end"))
  })

  it("a failed step does not block the next one on the same bag", async () => {
    await expect(withCartLock("cart_3", async () => { throw new Error("gateway down") })).rejects.toThrow("gateway down")
    await expect(withCartLock("cart_3", async () => "ok")).resolves.toBe("ok")
  })

  it("tells the owner how much, how many times and which payments", () => {
    const text = TG.doublePayment({ gateway: "SSLCommerz", cart: "cart_9", amount: 1590, times: 2, refs: ["BT1", "BT2"] })
    expect(text).toContain("Paid twice")
    expect(text).toContain("৳1,590")
    expect(text).toContain("2 times")
    expect(text).toContain("BT1, BT2")
  })
})
