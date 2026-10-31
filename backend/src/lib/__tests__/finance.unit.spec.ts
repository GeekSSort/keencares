import { averageCost, changeDue, countsAsSale, drawer, grossProfit, lineRefund, netProfit, purchaseTotal, refundTotal, spreadDiscount, taxDue, taxPart, dueLeft, maxDiscount, splitPayment, writeOffLoss, netSales, orderRates, roas, costPerOrder } from "../finance"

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

describe("a discount at the till", () => {
  const sum = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0) * 100) / 100
  it("is shared by value and adds up exactly", () => {
    expect(spreadDiscount([390, 395], 50)).toEqual([24.84, 25.16])
    expect(sum(spreadDiscount([390, 395], 50))).toBe(50)
    expect(spreadDiscount([585], 50)).toEqual([50])
    // three equal lines and ৳100: 33.33 + 33.33 + 33.34
    expect(spreadDiscount([200, 200, 200], 100)).toEqual([33.33, 33.33, 33.34])
    expect(sum(spreadDiscount([195, 2940, 3290, 150], 777))).toBe(777)
  })
  it("gives nothing for no discount and never more than the sale", () => {
    expect(spreadDiscount([390, 395], 0)).toEqual([0, 0])
    expect(spreadDiscount([], 50)).toEqual([])
    expect(spreadDiscount([100, 50], 500)).toEqual([100, 50])
    expect(spreadDiscount([100, 50], -20)).toEqual([0, 0])
  })
})

describe("sales tax (VAT / GST)", () => {
  it("finds the tax inside a price that includes it", () => {
    expect(taxPart(115, 15, true)).toBe(15) // Bangladesh, Saudi Arabia
    expect(taxPart(195, 15, true)).toBe(25.43)
    expect(taxPart(105, 5, true)).toBe(5) // UAE
    expect(taxPart(118, 18, true)).toBe(18) // India
  })
  it("adds the tax on top of a price that does not include it", () => {
    expect(taxPart(100, 15, false)).toBe(15)
    expect(taxPart(195, 9, false)).toBe(17.55) // Singapore
  })
  it("is nothing where there is no tax", () => {
    expect(taxPart(195, 0, true)).toBe(0)
    expect(taxPart(0, 15, true)).toBe(0)
  })
  it("owes what was collected less what was paid to suppliers", () => {
    expect(taxDue(1500, 400)).toEqual({ to_pay: 1100, credit: 0 })
    expect(taxDue(300, 450)).toEqual({ to_pay: 0, credit: 150 })
    expect(taxDue(0, 0)).toEqual({ to_pay: 0, credit: 0 })
  })
})

describe("split payment, credit, write-offs, discount limit", () => {
  it("gives the second method its part and the main method the rest", () => {
    expect(splitPayment(500, "cash", { method: "bkash", amount: 200 })).toEqual({ cash: 300, bkash: 200 })
    expect(splitPayment(544.05, "cash", { method: "due", amount: 44.05 })).toEqual({ cash: 500, due: 44.05 })
  })
  it("is the whole total on one method when there is no second one", () => {
    expect(splitPayment(500, "card")).toEqual({ card: 500 })
    expect(splitPayment(500, "cash", { method: "cash", amount: 100 })).toEqual({ cash: 500 })
  })
  it("never lets the second part exceed the total", () => {
    expect(splitPayment(500, "cash", { method: "due", amount: 900 })).toEqual({ due: 500 })
  })
  it("parts always add up to the total", () => {
    const parts = splitPayment(333.33, "cash", { method: "card", amount: 111.11 })
    expect(Math.round((parts.cash + parts.card) * 100) / 100).toBe(333.33)
  })
  it("works out what a customer still owes", () => {
    expect(dueLeft(500, 200, 0)).toBe(300)
    expect(dueLeft(500, 200, 300)).toBe(0)
    expect(dueLeft(500, 600, 0)).toBe(0)
  })
  it("values written-off stock at cost, unknown cost as nothing", () => {
    expect(writeOffLoss([{ quantity: 3, cost: 118.75 }, { quantity: 2, cost: null }])).toBe(356.25)
    expect(netProfit(1000, 300, 356.25)).toBe(343.75)
  })
  it("caps a cashier's discount at a percent, in whole taka", () => {
    expect(maxDiscount(585, 10)).toBe(58)
    expect(maxDiscount(585, null)).toBe(585)
    expect(maxDiscount(585, 0)).toBe(0)
  })
})

describe("order KPIs", () => {
  const o = (confirmation?: string, courier?: string, status = "pending") => ({ status, metadata: { ...(confirmation ? { kc_confirmation: confirmation } : {}), ...(courier ? { kc_courier: { status: courier } } : {}) } })
  it("net sales is products sold less refunds, to the paisa", () => {
    expect(netSales(5100.4, 309.69)).toBe(4790.71)
    expect(netSales(0, 0)).toBe(0)
  })
  it("rates count only what has an answer", () => {
    const r = orderRates([
      o("confirmed", "delivered"), o("confirmed", "delivered"), o("confirmed", "delivered"), // delivered
      o("confirmed", "cancelled"), // the courier brought it back
      o("confirmed", "in_transit"), o("confirmed"), // still on the way / not booked: not in the delivery rate
      o("cancelled"), // refused on the call
      o(), o(), // still waiting for the call: not in the confirmation rate
      o(undefined, undefined, "canceled"), // cancelled on Medusa's order page
    ])
    expect(r).toMatchObject({ placed: 10, confirmed: 6, refused: 2, delivered: 3, returned: 1, cancelled: 3 })
    expect(r.confirmation_rate).toBe(75) // 6 of 8 answered
    expect(r.delivery_rate).toBe(75) // 3 of 4 finished trips
    expect(r.cancellation_rate).toBe(30) // refused, Medusa-cancelled and brought back, of 10
  })
  it("is null, not 0%, when there is nothing yet", () => {
    expect(orderRates([])).toMatchObject({ confirmation_rate: null, delivery_rate: null, cancellation_rate: null })
    expect(orderRates([o()]).confirmation_rate).toBeNull()
  })
})

describe("automatic sale price", () => {
  const { salePrice } = require("../finance") as typeof import("../finance")
  it("takes a percent or taka off and rounds to whole taka", () => {
    expect(salePrice(295, "percentage", 10)).toBe(266) // 265.5
    expect(salePrice(300, "percentage", 15)).toBe(255)
    expect(salePrice(300, "fixed", 50)).toBe(250)
  })
  it("never goes below ৳1, and leaves out a product the sale would not lower", () => {
    expect(salePrice(40, "fixed", 100)).toBe(1)
    expect(salePrice(1, "percentage", 10)).toBeNull()
    expect(salePrice(4, "percentage", 10)).toBeNull() // 3.6 rounds back to 4
  })
})

describe("ads", () => {
  it("roas is sales over spend, and nothing to show while nothing was spent", () => {
    expect(roas(3000, 1500)).toBe(2)
    expect(roas(1000, 300)).toBe(3.33)
    expect(roas(1000, 0)).toBeNull()
  })
  it("cost per order is spend over orders that stayed", () => {
    expect(costPerOrder(1500, 2)).toBe(750)
    expect(costPerOrder(1500, 0)).toBeNull()
  })
})
