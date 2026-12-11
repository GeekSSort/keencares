import { isOnWebsite } from "../website"

describe("isOnWebsite", () => {
  const shop = ["sc_shop"]
  it("is on the website when the product is in the shop's sales channel", () => {
    expect(isOnWebsite({ sales_channels: [{ id: "sc_other" }, { id: "sc_shop" }] }, shop)).toBe(true)
  })
  it("is hidden when it is in no channel, only another one, or the link is empty", () => {
    expect(isOnWebsite({ sales_channels: [] }, shop)).toBe(false)
    expect(isOnWebsite({ sales_channels: [{ id: "sc_other" }] }, shop)).toBe(false)
    expect(isOnWebsite({ sales_channels: [null] }, shop)).toBe(false)
    expect(isOnWebsite({}, shop)).toBe(false)
  })
})
