import { looksLikePercent } from "../../admin/lib/discount-check"

describe("a ৳ off code that was probably meant as a percentage", () => {
  it("is asked about when the amount is small", () => {
    expect(looksLikePercent("fixed", 5)).toBe(true)
    expect(looksLikePercent("fixed", 49)).toBe(true)
  })

  it("is saved without a question when it is a normal taka amount, or a percentage", () => {
    expect(looksLikePercent("fixed", 50)).toBe(false)
    expect(looksLikePercent("fixed", 500)).toBe(false)
    expect(looksLikePercent("percentage", 5)).toBe(false)
  })
})
