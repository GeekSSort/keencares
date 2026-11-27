import { cardStage, DESK_LISTS, stageOf, type Stage } from "../order-lifecycle"

const order = (o: { confirmation?: string; courier?: string; status?: string; fulfillments?: number } = {}) => ({
  status: o.status ?? "pending",
  metadata: { kc_confirmation: o.confirmation, ...(o.courier ? { kc_courier: { status: o.courier } } : {}) },
  fulfillments: Array.from({ length: o.fulfillments ?? 0 }, () => ({ delivered_at: null })),
})

describe("the Order desk's lists", () => {
  // a parcel cancelled in CarryBee became "returned", which no list took: the order left the desk without a word
  it("puts every order that is not delivered on exactly one list", () => {
    const stages: Stage[] = ["pending", "confirmed", "booked", "in_transit", "returned", "cancelled"]
    for (const s of stages) expect([s, Object.values(DESK_LISTS).filter((l) => l.includes(s)).length]).toEqual([s, 1])
    expect(Object.values(DESK_LISTS).flat()).not.toContain("delivered")
  })
  it("lists a parcel the courier cancelled or returned under returned", () => {
    for (const courier of ["cancelled", "returned"]) {
      expect(DESK_LISTS.returned).toContain(stageOf(order({ confirmation: "confirmed", courier, fulfillments: 1 })))
    }
  })
})

describe("the order card's stage", () => {
  it("says returned, not 'with courier', once the courier cancelled the parcel", () => {
    expect(cardStage(order({ confirmation: "confirmed", courier: "cancelled", fulfillments: 1 }))).toBe("returned")
  })
  it("keeps its words for the rest", () => {
    expect(cardStage(order())).toBe("placed")
    expect(cardStage(order({ confirmation: "confirmed" }))).toBe("confirmed")
    expect(cardStage(order({ confirmation: "confirmed", courier: "booked" }))).toBe("shipped")
    expect(cardStage(order({ confirmation: "confirmed", courier: "in_transit" }))).toBe("shipped")
    expect(cardStage(order({ confirmation: "confirmed", courier: "delivered" }))).toBe("delivered")
    // handed over by hand: a fulfillment, no courier record
    expect(cardStage(order({ confirmation: "confirmed", fulfillments: 1 }))).toBe("shipped")
    expect(cardStage(order({ fulfillments: 1 }))).toBe("shipped")
    expect(cardStage(order({ status: "canceled", courier: "cancelled" }))).toBe("cancelled")
  })
})
