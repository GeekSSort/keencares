import { mapPathao, mapSteadfast } from "../couriers"
import { syncLooksDown } from "../courier-sync"

describe("a courier that does not know is 'no news', never 'in transit'", () => {
  it("Steadfast: its own 'unknown' and an empty word give no status; the rest map as before", () => {
    expect(mapSteadfast("unknown")).toBeNull()
    expect(mapSteadfast("")).toBeNull()
    expect(mapSteadfast("delivered")).toBe("delivered")
    expect(mapSteadfast("partial_delivered")).toBe("delivered")
    expect(mapSteadfast("cancelled")).toBe("cancelled")
    for (const s of ["pending", "in_review", "hold", "delivered_approval_pending"]) expect(mapSteadfast(s)).toBe("in_transit")
  })
  it("Pathao: unknown or empty gives no status; delivered, return and cancel map as before", () => {
    expect(mapPathao("unknown")).toBeNull()
    expect(mapPathao("")).toBeNull()
    expect(mapPathao("Delivered")).toBe("delivered")
    expect(mapPathao("Partial Delivered")).toBe("in_transit")
    expect(mapPathao("Return")).toBe("cancelled")
    expect(mapPathao("Pickup Cancel")).toBe("cancelled")
    expect(mapPathao("On The Way")).toBe("in_transit")
  })
})

describe("syncLooksDown: tell the owner when the courier answered for none of the parcels", () => {
  const H = 3_600_000
  it("needs at least three parcels, all failing", () => {
    expect(syncLooksDown(2, 2, null, 0)).toBe(false)
    expect(syncLooksDown(5, 4, null, 0)).toBe(false)
    expect(syncLooksDown(3, 3, null, 0)).toBe(true)
    expect(syncLooksDown(0, 0, null, 0)).toBe(false)
  })
  it("speaks at most every six hours", () => {
    expect(syncLooksDown(4, 4, 0, 5 * H)).toBe(false)
    expect(syncLooksDown(4, 4, 0, 6 * H)).toBe(true)
  })
})
