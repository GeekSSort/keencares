import { daysToExpiry, expiryState, validExpiry, batchesLeft, tillExpiry } from "../expiry"

describe("expiry dates", () => {
  it("is good until the last day of the printed month", () => {
    expect(daysToExpiry("2026-10", "2026-10-31")).toBe(0)
    expect(daysToExpiry("2026-10", "2026-10-05")).toBe(26)
    expect(daysToExpiry("2026-10", "2026-11-01")).toBe(-1)
    expect(daysToExpiry("2028-02", "2028-02-01")).toBe(28) // leap year: 29 Feb is the last day
  })
  it("sorts into expired, expiring within 90 days, and fine", () => {
    expect(expiryState("2026-09", "2026-10-05")).toBe("expired")
    expect(expiryState("2026-10", "2026-10-05")).toBe("soon")
    expect(expiryState("2026-12", "2026-10-05")).toBe("soon") // 87 days
    expect(expiryState("2027-01", "2026-10-05")).toBe("ok") // 118 days
  })
  it("only accepts a year and a real month", () => {
    expect(validExpiry("2027-03")).toBe(true)
    expect(validExpiry("2027-13")).toBe(false)
    expect(validExpiry("03/2027")).toBe(false)
    expect(validExpiry(null)).toBe(false)
  })
})

describe("batchesLeft", () => {
  const two = [{ expiry: "2027-01", quantity: 10 }, { expiry: "2027-06", quantity: 10 }]
  it("keeps every delivery while nothing has sold", () => {
    expect(batchesLeft(20, two, null)).toEqual([{ expiry: "2027-01", quantity: 10 }, { expiry: "2027-06", quantity: 10 }])
  })
  it("takes sold pieces from the oldest date first", () => {
    expect(batchesLeft(14, two, null)).toEqual([{ expiry: "2027-01", quantity: 4 }, { expiry: "2027-06", quantity: 10 }])
    expect(batchesLeft(7, two, null)).toEqual([{ expiry: "2027-06", quantity: 7 }])
  })
  it("gives pieces no delivery explains the product's own date", () => {
    expect(batchesLeft(25, two, "2026-11")).toEqual([{ expiry: "2026-11", quantity: 5 }, { expiry: "2027-01", quantity: 10 }, { expiry: "2027-06", quantity: 10 }])
    expect(batchesLeft(25, two, null)).toEqual(batchesLeft(20, two, null))
  })
  it("falls back to the product's date when there are no deliveries", () => {
    expect(batchesLeft(6, [], "2027-03")).toEqual([{ expiry: "2027-03", quantity: 6 }])
    expect(batchesLeft(0, two, "2027-03")).toEqual([])
  })
  it("tells the till about the soonest date still on the shelf, only when it matters", () => {
    const today = "2026-12-20"
    // 10 on the shelf, deliveries of 6 (expired) and 10 (fine): the newest 10 are what is left, so nothing to say
    expect(tillExpiry(10, [{ expiry: "2026-11", quantity: 6 }, { expiry: "2028-01", quantity: 10 }], null, today)).toBeNull()
    // 12 on the shelf: 2 of the old delivery are still there
    expect(tillExpiry(12, [{ expiry: "2026-11", quantity: 6 }, { expiry: "2028-01", quantity: 10 }], null, today)).toEqual({ month: "2026-11", state: "expired" })
    // close but not passed
    expect(tillExpiry(5, [], "2027-02", today)).toEqual({ month: "2027-02", state: "soon" })
    // uncounted stock: the product's own date stands
    expect(tillExpiry(null, [], "2026-10", today)).toEqual({ month: "2026-10", state: "expired" })
    expect(tillExpiry(null, [], null, today)).toBeNull()
    expect(tillExpiry(3, [], "2029-01", today)).toBeNull()
  })
})
