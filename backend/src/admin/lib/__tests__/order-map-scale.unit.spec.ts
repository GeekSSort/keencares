import { BLUE, EMPTY, ORANGE, colourOf, stepOf, stepsFor, valueOf, type PlaceStat } from "../order-map-scale"

const stat = (o: Partial<PlaceStat>): PlaceStat => ({
  orders: 10, sales: 10000, kept: 8, cancelled: 2, returned: 1, delivered: 6, open: 1, cod: 9, prepaid: 1,
  cancel_rate: 20, return_rate: 14, delivered_rate: 60, average: 1250, top_categories: [], top_products: [], ...o,
})

describe("order map scale", () => {
  it("a place with no orders, or too few for a rate, has no value", () => {
    expect(valueOf(undefined, "orders")).toBeNull()
    expect(valueOf(stat({ orders: 0 }), "orders")).toBeNull()
    expect(valueOf(stat({ orders: 3 }), "cancel_rate")).toBeNull()
    expect(valueOf(stat({ delivered: 2, returned: 1 }), "return_rate")).toBeNull()
    expect(valueOf(stat({ kept: 2 }), "average")).toBeNull()
    expect(valueOf(stat({ orders: 3 }), "orders")).toBe(3)
  })
  it("rates use fixed steps; amounts by thirds of the largest value, so a small district is not lost next to Dhaka", () => {
    expect(stepsFor("cancel_rate", [1, 99])).toEqual([5, 10, 20, 30])
    expect(stepsFor("orders", [2247, 41])).toEqual([28, 84, 250, 750])
    expect(stepsFor("orders", [])).toEqual([0, 0, 0, 0])
  })
  it("a value lands in the step below the first edge it is under; the top step has no edge", () => {
    expect(stepOf(0, [5, 10, 20, 30])).toBe(0)
    expect(stepOf(5, [5, 10, 20, 30])).toBe(1)
    expect(stepOf(29, [5, 10, 20, 30])).toBe(3)
    expect(stepOf(80, [5, 10, 20, 30])).toBe(4)
  })
  it("amounts are blue, rates orange, nothing is grey", () => {
    expect(colourOf(100, "orders", [10, 25, 50, 75])).toBe(BLUE[4])
    expect(colourOf(25, "cancel_rate", [5, 10, 20, 30])).toBe(ORANGE[3])
    expect(colourOf(null, "sales", [1, 2, 3, 4])).toBe(EMPTY)
  })
})
