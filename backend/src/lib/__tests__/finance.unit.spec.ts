import { averageCost, changeDue, countsAsSale, drawer, grossProfit, lineRefund, netProfit, purchaseTotal, refundTotal } from "../finance"

describe("which orders count as sales", () => {
  it("leaves out cancelled orders, refused calls and parcels that came back", () => {
    expect(countsAsSale({ status: "pending", metadata: {} })).toBe(true)
    expect(countsAsSale({ status: "completed", metadata: { kc_confirmation: "confirmed", kc_courier: { status: "delivered" } } })).toBe(true)
    expect(countsAsSale({ status: "canceled" })).toBe(false)
    expect(countsAsSale({ status: "pending", metadata: { kc_confirmation: "cancelled" } })).toBe(false)
    expect(countsAsSale({ status: "pending", metadata: { kc_confirmation: "confirmed", kc_courier: { status: "cancelled" } } })).toBe(false)
    expect(countsAsSale({ status: "pending", metadata: null })).toBe(true)
  })
})

describe("average cost after a purchase", () => {
  it("weights by quantity", () => {
    expect(averageCost(6, 150, 10, 100)).toBe(118.75) // (900 + 1000) / 16
    expect(averageCost(10, 100, 10, 200)).toBe(150)
  })
  it("takes the new price when nothing is on the shelf or no cost was known", () => {
    expect(averageCost(0, 150, 10, 100)).toBe(100)
    expect(averageCost(-2, 150, 10, 100)).toBe(100)
    expect(averageCost(6, null, 10, 100)).toBe(100)
  })
  it("keeps two decimals", () => {
    expect(averageCost(3, 100, 4, 133.33)).toBe(119.05) // 833.32 / 7 = 119.0457
  })
  it("adds up a purchase in whole taka", () => {
    expect(purchaseTotal([{ quantity: 12, cost: 300 }, { quantity: 5, cost: 412.5 }])).toBe(5663) // 5662.5 rounds up
    expect(purchaseTotal([])).toBe(0)
  })
})

describe("refunds", () => {
  it("gives back the paid price of the pieces returned", () => {
    expect(lineRefund(390, 2, 1)).toBe(195)
    expect(lineRefund(390, 2, 2)).toBe(390)
  })
  it("never loses or invents money when the price does not divide evenly", () => {
    // 3 pieces bought for ৳1,000 with a discount
    expect(lineRefund(1000, 3, 3)).toBe(1000)
    // one at a time: the line total shrinks by what was refunded
    const first = lineRefund(1000, 3, 1)
    const second = lineRefund(1000 - first, 2, 1)
    const third = lineRefund(1000 - first - second, 1, 1)
    expect([first, second, third]).toEqual([333.33, 333.34, 333.33])
    expect(Math.round((first + second + third) * 100)).toBe(100000)
  })
  it("keeps the paisa a percentage discount leaves (3 x ৳195 less 7% = ৳544.05)", () => {
    // the order line as the shop reports it after each return
    expect(lineRefund(544.05, 3, 1)).toBe(181.35)
    expect(lineRefund(362.7, 2, 1)).toBe(181.35)
    expect(lineRefund(181.35, 1, 1)).toBe(181.35)
    expect(refundTotal([{ lineTotal: 544.05, remaining: 3, quantity: 3 }], 544.05, 0)).toBe(544.05)
    expect(refundTotal([{ lineTotal: 181.35, remaining: 1, quantity: 1 }], 544.05, 362.7)).toBe(181.35)
  })
  it("refunds nothing for nothing, and never more pieces than are left", () => {
    expect(lineRefund(390, 2, 0)).toBe(0)
    expect(lineRefund(390, 0, 1)).toBe(0)
    expect(lineRefund(390, 2, 5)).toBe(390)
  })
  it("is capped by what was paid and not yet refunded", () => {
    const lines = [{ lineTotal: 390, remaining: 2, quantity: 2 }, { lineTotal: 395, remaining: 1, quantity: 1 }]
    expect(refundTotal(lines, 785, 0)).toBe(785)
    expect(refundTotal(lines, 785, 195)).toBe(590)
    expect(refundTotal(lines, 0, 0)).toBe(0) // an unpaid cash-on-delivery order
    expect(refundTotal(lines, 500, 600)).toBe(0)
  })
})

describe("profit", () => {
  it("is sales minus cost, with the margin as a whole percent", () => {
    const p = grossProfit([{ sales: 390, pieces: 2, unitCost: 120 }, { sales: 395, pieces: 1, unitCost: 450 }])
    expect(p).toMatchObject({ sales: 785, cost: 690, profit: 95, margin: 12, units: 3, unknown_units: 0 })
  })
  it("shows a loss as a negative profit", () => {
    expect(grossProfit([{ sales: 395, pieces: 1, unitCost: 450 }])).toMatchObject({ profit: -55, margin: -14 })
  })
  it("leaves products with no cost price out instead of treating them as free", () => {
    const p = grossProfit([{ sales: 390, pieces: 2, unitCost: 120 }, { sales: 2550, pieces: 1, unitCost: null }])
    expect(p).toMatchObject({ sales: 390, cost: 240, profit: 150, margin: 38, units: 2, unknown_units: 1, unknown_sales: 2550 })
  })
  it("ignores lines that were fully returned, and is zero with no sales", () => {
    expect(grossProfit([{ sales: 0, pieces: 0, unitCost: 120 }])).toMatchObject({ sales: 0, cost: 0, profit: 0, margin: 0, units: 0 })
    expect(grossProfit([])).toMatchObject({ profit: 0, margin: 0 })
  })
  it("handles a cost price with decimals without drifting", () => {
    expect(grossProfit([{ sales: 585, pieces: 3, unitCost: 118.75 }])).toMatchObject({ cost: 356.25, profit: 228.75, margin: 39 })
  })
  it("takes expenses off for net profit", () => {
    expect(netProfit(250, 450)).toBe(-200)
    expect(netProfit(250, 0)).toBe(250)
  })
})

describe("the cash drawer", () => {
  it("expects what was left plus cash taken minus cash refunded", () => {
    expect(drawer(0, 22225, 7170)).toEqual({ expected: 15055, difference: null })
    expect(drawer(1000, 195, 0, 1195)).toEqual({ expected: 1195, difference: 0 })
    expect(drawer(500, 1000, 200, 1280)).toEqual({ expected: 1300, difference: -20 }) // short
    expect(drawer(500, 1000, 200, 1370)).toEqual({ expected: 1300, difference: 70 }) // over
  })
  it("is counted in whole taka even when a sale carried paisa", () => {
    expect(drawer(1000, 544.05, 0)).toEqual({ expected: 1544, difference: null })
    expect(drawer(1000, 544.05, 181.35, 1363)).toEqual({ expected: 1363, difference: 0 }) // 1362.70 rounds to 1363
    expect(drawer(0, 0.1 + 0.2, 0).expected).toBe(0)
  })
  it("gives change", () => {
    expect(changeDue(600, 544.05)).toBe(55.95)
    expect(changeDue(7000, 6580)).toBe(420)
    expect(changeDue(6000, 6580)).toBe(-580)
  })
})
