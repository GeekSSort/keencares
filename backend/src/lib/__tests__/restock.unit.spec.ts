import { canMarkDelivered, canRestock, restockLines } from "../order-lifecycle"

const order = (courier: string, more: Record<string, unknown> = {}) => ({ status: "pending", metadata: { kc_confirmation: "confirmed", kc_courier: { status: courier }, ...more }, fulfillments: [{ delivered_at: null }] })

describe("canRestock", () => {
  it("is only for a parcel that came back", () => {
    for (const s of ["cancelled", "returned"]) expect(canRestock(order(s)).ok).toBe(true)
    for (const s of ["booked", "in_transit", "delivered"]) expect(canRestock(order(s)).ok).toBe(false)
  })
  it("works once", () => {
    expect(canRestock(order("returned", { kc_restocked: { lines: [] } })).ok).toBe(false)
    // Undo writes null: it can be done again
    expect(canRestock(order("returned", { kc_restocked: null })).ok).toBe(true)
  })
  it("stops 'Delivered by hand' while the goods are counted on the shelf", () => {
    expect(canMarkDelivered(order("returned")).ok).toBe(true)
    expect(canMarkDelivered(order("returned", { kc_restocked: { lines: [] } })).ok).toBe(false)
  })
})

describe("restockLines", () => {
  const items = [
    { variant_id: "v1", product_title: "Zinc", detail: { fulfilled_quantity: 2 } },
    { variant_id: "v2", product_title: "Cream", detail: { fulfilled_quantity: 1 } },
    { variant_id: "v3", product_title: "Never left", detail: { fulfilled_quantity: 0 } },
    { variant_id: "v4", product_title: "Part came back already", detail: { fulfilled_quantity: 3, return_received_quantity: 2 } },
  ]
  it("adds what left the shelf and has not come back another way, for counted products only", () => {
    expect(restockLines(items, (id) => id !== "v2")).toEqual({
      lines: [{ variant_id: "v1", quantity: 2, title: "Zinc" }, { variant_id: "v4", quantity: 1, title: "Part came back already" }],
      uncounted: ["Cream"],
    })
  })
  it("adds nothing for a parcel whose books never took stock", () => {
    expect(restockLines([{ variant_id: "v1", detail: { fulfilled_quantity: 0 } }, { variant_id: "v2" }], () => true)).toEqual({ lines: [], uncounted: [] })
  })
})
