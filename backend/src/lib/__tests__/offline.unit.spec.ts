import { planOfflineDiscount, planOversell } from "../offline"

const row = (id: string, stocked: number, reserved = 0, extra: Record<string, unknown> = {}) => ({
  id, manage_inventory: true, allow_backorder: false, product: { title: `Product ${id}` },
  inventory_items: [{ inventory: { location_levels: [{ stocked_quantity: stocked, reserved_quantity: reserved }] } }], ...extra,
})

describe("planOversell: a sale that needs more than the shelf count shows", () => {
  it("leaves a sale that fits alone", () => {
    expect(planOversell([row("v1", 5)], [{ variant_id: "v1", quantity: 5 }])).toEqual({ fixes: [], notes: [] })
  })
  it("lifts the count just enough, counting what is already reserved, and says to recount", () => {
    const r = planOversell([row("v1", 3, 1)], [{ variant_id: "v1", quantity: 5 }]) // available 2, wanted 5
    expect(r.fixes).toEqual([{ variant_id: "v1", stocked: 6 }])
    expect(r.notes[0]).toMatch(/Product v1: 3 more sold than the shelf count showed/)
  })
  it("adds up the same product on several lines", () => {
    expect(planOversell([row("v1", 2)], [{ variant_id: "v1", quantity: 2 }, { variant_id: "v1", quantity: 2 }]).fixes).toEqual([{ variant_id: "v1", stocked: 4 }])
  })
  it("ignores products that do not track stock or allow backorders", () => {
    expect(planOversell([row("v1", 0, 0, { manage_inventory: false }), row("v2", 0, 0, { allow_backorder: true })], [{ variant_id: "v1", quantity: 9 }, { variant_id: "v2", quantity: 9 }])).toEqual({ fixes: [], notes: [] })
  })
  it("copes with a product that has no stock level yet", () => {
    expect(planOversell([{ id: "v1", manage_inventory: true, inventory_items: [] }], [{ variant_id: "v1", quantity: 2 }]).fixes).toEqual([{ variant_id: "v1", stocked: 2 }])
  })
})

describe("planOfflineDiscount: booking an offline sale at today's prices", () => {
  const now = new Map([["a", 100], ["b", 50]])
  it("books exactly what was charged when the prices did not change", () => {
    const p = planOfflineDiscount([{ variant_id: "a", quantity: 2, unit_price: 100 }], now, 0)
    expect(p).toMatchObject({ worthNow: 200, worthCharged: 200, discount: 0, note: null, missing: [] })
  })
  it("turns the cashier's discount and a price raised during the outage into one discount", () => {
    expect(planOfflineDiscount([{ variant_id: "a", quantity: 2, unit_price: 90 }], now, 10).discount).toBe(30) // worth 200 now, charged 180-10
  })
  it("cannot book a price that went DOWN as a surcharge: it says by how much more was taken", () => {
    const p = planOfflineDiscount([{ variant_id: "b", quantity: 1, unit_price: 80 }], now, 0)
    expect(p.discount).toBe(0)
    expect(p.note).toMatch(/৳30 more was taken/)
  })
  it("reports a product that is no longer in the catalogue", () => {
    expect(planOfflineDiscount([{ variant_id: "gone", quantity: 1, unit_price: 10 }], now).missing).toEqual(["gone"])
  })
  it("rounds to whole taka", () => {
    expect(planOfflineDiscount([{ variant_id: "a", quantity: 1, unit_price: 99.4 }], now, 0).discount).toBe(1)
  })
})
