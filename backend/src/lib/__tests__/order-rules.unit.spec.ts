import { orderPhoneProblem } from "../order-rules"

describe("orderPhoneProblem: an order needs a mobile number", () => {
  it("accepts a valid number in any of the usual forms", () => {
    for (const phone of ["01712345678", "+8801712345678", "8801712345678"]) {
      expect(orderPhoneProblem({ shipping_address: { phone } })).toBeNull()
    }
  })
  it("refuses a missing, empty, short or non-numeric number", () => {
    for (const phone of [undefined, null, "", "0123", "abc", "01212345678", "0171234567"]) {
      expect(orderPhoneProblem({ shipping_address: { phone } })).toMatch(/mobile number/i)
    }
    expect(orderPhoneProblem({ shipping_address: null })).toMatch(/mobile number/i)
    expect(orderPhoneProblem({})).toMatch(/mobile number/i)
    expect(orderPhoneProblem(undefined)).toMatch(/mobile number/i)
  })
  it("the till is exempt: a walk-in's number is optional", () => {
    expect(orderPhoneProblem({ metadata: { kc_channel: "counter" }, shipping_address: { phone: "" } })).toBeNull()
  })
  it("any other channel value is not exempt", () => {
    expect(orderPhoneProblem({ metadata: { kc_channel: "web" }, shipping_address: { phone: "" } })).toMatch(/mobile number/i)
  })
})
