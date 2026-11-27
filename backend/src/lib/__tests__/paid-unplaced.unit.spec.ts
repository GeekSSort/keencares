import { flagPaidUnplaced, shouldRemind, sweepPaidUnplaced } from "../paid-unplaced"
import { sameAmount } from "../payment-amount"
import { TG } from "../telegram"

const HOUR = 3_600_000
const NOW = Date.parse("2026-11-27T10:00:00Z")

/** a container with just the two services these functions use */
function fake(carts: Record<string, { metadata: Record<string, any>; completed_at: null }>) {
  const updates: { id: string; metadata: any }[] = []
  const container: any = {
    resolve: (key: string) => {
      if (key === "cart") {
        return {
          retrieveCart: async (id: string) => ({ id, metadata: carts[id]?.metadata }),
          updateCarts: async (id: string, data: any) => { updates.push({ id, metadata: data.metadata }); carts[id].metadata = data.metadata },
        }
      }
      if (key === "query") {
        return { graph: async () => ({ data: Object.entries(carts).map(([id, c]) => ({ id, ...c })) }) }
      }
      throw new Error(`unexpected ${key}`)
    },
  }
  return { container, updates }
}

describe("shouldRemind: the owner is told, then reminded at most every 6 hours", () => {
  it("tells at once, stays quiet for 6 hours, then reminds", () => {
    expect(shouldRemind({}, NOW)).toBe(true)
    expect(shouldRemind({ alerted_at: new Date(NOW - 5 * HOUR).toISOString() }, NOW)).toBe(false)
    expect(shouldRemind({ alerted_at: new Date(NOW - 6 * HOUR).toISOString() }, NOW)).toBe(true)
  })
})

describe("flagPaidUnplaced marks the bag", () => {
  it("writes the record, keeps the bag's other metadata, and stamps when the owner was told", async () => {
    const { container, updates } = fake({ cart_1: { metadata: { kc_note: "call first" }, completed_at: null } })
    await flagPaidUnplaced(container, "cart_1", { gateway: "bKash", ref: "TRX1", amount: 450, error: "out of stock" }, NOW)
    expect(updates).toHaveLength(1)
    const m = updates[0].metadata
    expect(m.kc_note).toBe("call first")
    expect(m.kc_paid_unplaced).toMatchObject({ gateway: "bKash", ref: "TRX1", amount: 450, error: "out of stock", at: new Date(NOW).toISOString(), alerted_at: new Date(NOW).toISOString() })
  })
  it("does not tell the owner again within 6 hours when the same bag fails again", async () => {
    const first = new Date(NOW - 2 * HOUR).toISOString()
    const { container, updates } = fake({ cart_1: { metadata: { kc_paid_unplaced: { gateway: "bKash", ref: "TRX1", amount: 450, error: "x", at: first, alerted_at: first } }, completed_at: null } })
    await flagPaidUnplaced(container, "cart_1", { gateway: "bKash", ref: "TRX1", amount: 450, error: "again" }, NOW)
    expect(updates[0].metadata.kc_paid_unplaced.alerted_at).toBe(first)
    expect(updates[0].metadata.kc_paid_unplaced.at).toBe(first)
  })
  it("never throws, even if the bag cannot be read", async () => {
    const container: any = { resolve: () => ({ retrieveCart: async () => { throw new Error("gone") } }) }
    await expect(flagPaidUnplaced(container, "cart_x", { gateway: "bKash", ref: "T", amount: 1, error: "e" }, NOW)).resolves.toBeUndefined()
  })
})

describe("sweepPaidUnplaced tries again", () => {
  const rec = (extra: object = {}) => ({ gateway: "bKash", ref: "T", amount: 100, error: "e", at: new Date(NOW - HOUR).toISOString(), ...extra })
  it("places a marked bag, leaves unmarked and already recovered ones alone, and counts what is still waiting", async () => {
    const { container } = fake({
      a: { metadata: { kc_paid_unplaced: rec() }, completed_at: null },
      b: { metadata: { kc_paid_unplaced: rec() }, completed_at: null },
      c: { metadata: {}, completed_at: null },
      d: { metadata: { kc_paid_unplaced: rec({ recovered_at: "2026-11-26T00:00:00Z" }) }, completed_at: null },
    })
    const tried: string[] = []
    const out = await sweepPaidUnplaced(container, async (id) => { tried.push(id); if (id === "b") throw new Error("still out of stock"); return `order_${id}` }, NOW)
    expect(tried.sort()).toEqual(["a", "b"])
    expect(out).toEqual({ marked: 2, placed: 1, still: 1 })
  })
  it("a bag that keeps failing is stamped as told, so the next sweep stays quiet", async () => {
    const { container, updates } = fake({ a: { metadata: { kc_paid_unplaced: rec() }, completed_at: null } })
    await sweepPaidUnplaced(container, async () => { throw new Error("nope") }, NOW)
    expect(updates).toHaveLength(1)
    expect(updates[0].metadata.kc_paid_unplaced.alerted_at).toBe(new Date(NOW).toISOString())
    updates.length = 0
    await sweepPaidUnplaced(container, async () => { throw new Error("nope") }, NOW + HOUR)
    expect(updates).toHaveLength(0)
  })
})

describe("sameAmount", () => {
  it("compares to the paisa, not as raw floats", () => {
    expect(sameAmount(0.1 + 0.2, 0.3)).toBe(true)
    expect(sameAmount(544.05, 544.05)).toBe(true)
    expect(sameAmount(100, 101)).toBe(false)
    expect(sameAmount(100, 100.01)).toBe(false)
  })
})

describe("the owner's texts", () => {
  it("say what happened, the amount and the references", () => {
    const t = TG.paidNoOrder({ gateway: "bKash", cart: "cart_1", amount: 450, ref: "TRX1", error: "out of <stock>" })
    expect(t).toContain("Paid, but no order")
    expect(t).toContain("cart_1")
    expect(t).toContain("TRX1")
    expect(t).toContain("&lt;stock&gt;") // customers' and errors' text is escaped for Telegram
    expect(TG.paidRecovered({ cart: "cart_1", order: "order_9", gateway: "bKash", amount: 450 })).toContain("order_9")
    const m = TG.paymentMismatch({ gateway: "bKash", cart: "cart_1", asked: 100, charged: 120, ref: "T" })
    expect(m).toContain("Wrong amount")
  })
})
