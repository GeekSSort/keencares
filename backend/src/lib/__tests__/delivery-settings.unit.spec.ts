import { currentFee, effectiveFreeOver, envFee, normalizeDelivery, shippingPrices } from "../delivery-settings"

const NOTHING = { free_over: null, inside_fee: null, outside_fee: null }

describe("normalizeDelivery", () => {
  it("is 'not set' when nothing usable is stored", () => {
    for (const odd of [undefined, null, {}, "5000", 5000, [], { free_over: "5000" }, { free_over: 12.5 }, { free_over: -1 }, { free_over: NaN }, { free_over: 2_000_000 }, { free_over: null }, { inside_fee: -1, outside_fee: 20_000 }]) {
      expect(normalizeDelivery(odd)).toEqual(NOTHING)
    }
  })
  it("keeps a whole, non-negative number, 0 included", () => {
    expect(normalizeDelivery({ free_over: 5000 })).toEqual({ ...NOTHING, free_over: 5000 })
    expect(normalizeDelivery({ free_over: 0, inside_fee: 0, outside_fee: 150 })).toEqual({ free_over: 0, inside_fee: 0, outside_fee: 150 })
  })
})

describe("envFee", () => {
  it("is the server's fee, else 70 inside and 130 outside Dhaka", () => {
    expect(envFee("Inside Dhaka", {})).toBe(70)
    expect(envFee("Outside Dhaka", {})).toBe(130)
    expect(envFee("Inside Dhaka", { INSIDE_DHAKA_FEE: "80" })).toBe(80)
    expect(envFee("Outside Dhaka", { OUTSIDE_DHAKA_FEE: "abc" })).toBe(130)
  })
})

describe("effectiveFreeOver", () => {
  it("uses the owner's amount, even 0 (switched off), over the server setting", () => {
    expect(effectiveFreeOver({ free_over: 5000 }, "3000")).toBe(5000)
    expect(effectiveFreeOver({ free_over: 0 }, "3000")).toBe(0)
  })
  it("falls back to the server setting, and to none", () => {
    expect(effectiveFreeOver({ free_over: null }, "3000")).toBe(3000)
    expect(effectiveFreeOver({ free_over: null }, undefined)).toBe(0)
    expect(effectiveFreeOver({ free_over: null }, "")).toBe(0)
    expect(effectiveFreeOver({ free_over: null }, "abc")).toBe(0)
    expect(effectiveFreeOver({ free_over: null }, "-5")).toBe(0)
  })
})

describe("currentFee", () => {
  it("is the region's price, which wins at checkout, else the flat bdt one; the free-delivery price never counts", () => {
    const free = { amount: 0, currency_code: "bdt", price_rules: [{ attribute: "item_total" }] }
    const region = { amount: 90, currency_code: "bdt", price_rules: [{ attribute: "region_id" }] }
    const flat = { amount: 80, currency_code: "bdt", price_rules: [] }
    expect(currentFee([free, region, flat], 70)).toBe(90)
    expect(currentFee([free, flat], 70)).toBe(80)
  })
  it("uses the fallback when there is no flat price", () => {
    expect(currentFee(undefined, 70)).toBe(70)
    expect(currentFee([], 130)).toBe(130)
    expect(currentFee([{ amount: 0, currency_code: "bdt", price_rules: [{ attribute: "item_total" }] }], 130)).toBe(130)
  })
})

describe("shippingPrices", () => {
  it("is the fee for bdt and for the region, and nothing else, when free delivery is off", () => {
    expect(shippingPrices(70, "reg_1", 0)).toEqual([
      { currency_code: "bdt", amount: 70 },
      { region_id: "reg_1", amount: 70 },
    ])
  })
  it("adds a ৳0 price from the threshold up when it is on", () => {
    const prices = shippingPrices(130, "reg_1", 5000)
    expect(prices).toHaveLength(3)
    expect(prices[2]).toEqual({ currency_code: "bdt", amount: 0, rules: [{ attribute: "item_total", operator: "gte", value: 5000 }] })
  })
})
