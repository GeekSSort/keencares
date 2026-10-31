import { scoreRisk } from "../risk"

const none = { orders: 0, delivered: 0, cancelled: 0, courier: null }

describe("scoreRisk", () => {
  it("a first order from an unknown number is 'new', at the starting score", () => {
    expect(scoreRisk(none)).toMatchObject({ level: "new", score: 60, reasons: ["First order from this number"] })
  })
  it("delivered orders raise the score by 10 each, up to +30", () => {
    expect(scoreRisk({ ...none, orders: 1, delivered: 1 })).toMatchObject({ level: "low", score: 70 })
    expect(scoreRisk({ ...none, orders: 3, delivered: 3 }).score).toBe(90)
    expect(scoreRisk({ ...none, orders: 9, delivered: 9 }).score).toBe(90) // capped
  })
  it("cancelled orders lower it by 15 each, up to -40", () => {
    expect(scoreRisk({ ...none, orders: 1, cancelled: 1 })).toMatchObject({ level: "medium", score: 45 })
    expect(scoreRisk({ ...none, orders: 2, cancelled: 2 })).toMatchObject({ level: "high", score: 30 })
    expect(scoreRisk({ ...none, orders: 9, cancelled: 9 }).score).toBe(20) // capped
  })
  it("a courier's own record is averaged in with ours", () => {
    expect(scoreRisk({ ...none, orders: 1, courier: { total: 10, successful: 8 } }).score).toBe(70) // 60/2 + 80/2
    expect(scoreRisk({ ...none, orders: 1, courier: { total: 10, successful: 1 } })).toMatchObject({ level: "high", score: 35 })
    expect(scoreRisk({ ...none, orders: 1, delivered: 1, courier: { total: 10, successful: 5 } }).score).toBe(60)
  })
  it("a courier record with no parcels says nothing", () => {
    expect(scoreRisk({ ...none, orders: 1, courier: { total: 0, successful: 0 } }).score).toBe(60)
  })
  it("a number with a courier record is not 'new' even without orders of ours", () => {
    expect(scoreRisk({ ...none, courier: { total: 4, successful: 4 } }).level).toBe("low")
  })
  it("always stays between 0 and 100, and explains itself", () => {
    const r = scoreRisk({ orders: 4, delivered: 3, cancelled: 1, courier: { total: 10, successful: 10 } })
    expect(r.score).toBeLessThanOrEqual(100)
    expect(r.reasons).toEqual(expect.arrayContaining([expect.stringContaining("3 delivered"), expect.stringContaining("1 cancelled"), expect.stringContaining("Courier record: 10/10")]))
  })
})
