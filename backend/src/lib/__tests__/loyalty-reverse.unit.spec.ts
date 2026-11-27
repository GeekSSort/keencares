import { pointsToReverse, reversePointsForReturn } from "../loyalty"
import { saveStoreMeta } from "../store-meta"

describe("pointsToReverse: the refunded share of what the order earned, never more, never twice", () => {
  const s = { earn_per_taka: 100 } // one point per 100 taka
  it("takes back the points that belong to the refunded money", () => {
    expect(pointsToReverse(300, 8, 0, s)).toBe(3)
    expect(pointsToReverse(99, 8, 0, s)).toBe(0) // under one point's worth
  })
  it("never more than the order earned, and never what was already taken back", () => {
    expect(pointsToReverse(5000, 8, 0, s)).toBe(8)
    expect(pointsToReverse(300, 8, 6, s)).toBe(2)
    expect(pointsToReverse(300, 8, 8, s)).toBe(0)
    expect(pointsToReverse(300, 0, 0, s)).toBe(0) // the order earned nothing (older than the programme, or too small)
  })
})

/** a container whose kc service keeps loyalty rows in memory */
function loyaltyContainer(rows: any[], settings: object = {}) {
  const created: any[] = []
  const kcService = {
    listLoyaltyEntries: async (f: any) => rows.filter((r) => (!f.phone || r.phone === f.phone) && (!f.order_id || r.order_id === f.order_id)),
    createLoyaltyEntries: async (row: any) => { created.push(row); rows.push(row); return row },
  }
  const store = { listStores: async () => [{ id: "s1", metadata: { kc_loyalty: { on: true, earn_per_taka: 100, point_taka: 1, min_redeem: 500, since: "2020-01-01", ...settings } } }] }
  const container: any = { resolve: (k: string) => (k === "store" ? store : kcService) }
  return { container, created }
}

describe("reversePointsForReturn", () => {
  it("writes one negative adjust row on the order, with a note, and a second return cannot take more than was earned", async () => {
    const rows: any[] = [{ phone: "01711112222", order_id: "o1", kind: "earn", points: 8 }]
    const { container, created } = loyaltyContainer(rows)
    expect(await reversePointsForReturn(container, { phone: "01711112222", order_id: "o1", display_id: 7, refundTaka: 300 })).toBe(3)
    expect(created[0]).toMatchObject({ phone: "01711112222", order_id: "o1", kind: "adjust", points: -3, note: "Return on KC-7" })
    expect(await reversePointsForReturn(container, { phone: "01711112222", order_id: "o1", display_id: 7, refundTaka: 5000 })).toBe(5) // only what is left of the 8
    expect(await reversePointsForReturn(container, { phone: "01711112222", order_id: "o1", display_id: 7, refundTaka: 5000 })).toBe(0)
  })
  it("does nothing when the programme is off, there is no phone, or nothing was refunded", async () => {
    const rows: any[] = [{ phone: "01711112222", order_id: "o1", kind: "earn", points: 8 }]
    expect(await reversePointsForReturn(loyaltyContainer(rows, { on: false }).container, { phone: "01711112222", order_id: "o1", refundTaka: 300 })).toBe(0)
    expect(await reversePointsForReturn(loyaltyContainer(rows).container, { phone: "", order_id: "o1", refundTaka: 300 })).toBe(0)
    expect(await reversePointsForReturn(loyaltyContainer(rows).container, { phone: "01711112222", order_id: "o1", refundTaka: 0 })).toBe(0)
  })
})

describe("saveStoreMeta: only the given keys change, and the store is read again at the moment of writing", () => {
  it("two saves of different keys together keep both", async () => {
    let metadata: Record<string, unknown> = { kc_lang: "bn" }
    const stores = {
      // a slow read: the second save's read must wait for the first save to finish (the lock)
      listStores: async () => { const copy = { ...metadata }; await new Promise((r) => setTimeout(r, 15)); return [{ id: "s1", metadata: copy }] },
      updateStores: async (_id: string, data: { metadata: Record<string, unknown> }) => { metadata = data.metadata },
    }
    const container: any = { resolve: () => stores }
    await Promise.all([saveStoreMeta(container, { kc_tax: { on: true } }), saveStoreMeta(container, { kc_crm: { auto: false } }), saveStoreMeta(container, { kc_delivery: { free_over: 3000 } })])
    expect(metadata).toEqual({ kc_lang: "bn", kc_tax: { on: true }, kc_crm: { auto: false }, kc_delivery: { free_over: 3000 } })
  })
  it("says so when the store is not set up", async () => {
    const container: any = { resolve: () => ({ listStores: async () => [] }) }
    await expect(saveStoreMeta(container, { kc_x: 1 })).rejects.toThrow(/not set up/)
  })
})
