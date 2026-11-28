import { normalizeShopDetails, shopDetailProblems, SHOP_DETAIL_FIELDS } from "../shop-details"

describe("shop details", () => {
  it("is all empty when nothing is stored: the shop then shows what it already has", () => {
    const d = normalizeShopDetails(undefined)
    expect(Object.keys(d).sort()).toEqual(Object.keys(SHOP_DETAIL_FIELDS).sort())
    expect(Object.values(d).every((v) => v === "")).toBe(true)
  })
  it("tidies spaces and cuts to the box's length", () => {
    const d = normalizeShopDetails({ hours_en: "  9 AM \n  to   9 PM ", area_en: "x".repeat(100), phone: 12345 })
    expect(d.hours_en).toBe("9 AM to 9 PM")
    expect(d.area_en).toHaveLength(60)
    expect(d.phone).toBe("")
  })
  it("takes real numbers, an e-mail and https links", () => {
    const input = { phone: "+88 016210-20044", whatsapp: "01886298005", email: "contact@keencares.com", map_url: "https://maps.google.com/?q=x", facebook: "https://www.facebook.com/keencares" }
    expect(shopDetailProblems(input)).toEqual([])
    expect(normalizeShopDetails(input)).toMatchObject(input)
  })
  it("refuses what would break a link", () => {
    const input = { phone: "call us", email: "contact", facebook: "javascript:alert(1)", instagram: "www.instagram.com/x", map_url: "https://a b.com" }
    expect(shopDetailProblems(input).sort()).toEqual(["email", "facebook", "instagram", "map_url", "phone"])
    expect(normalizeShopDetails(input)).toMatchObject({ phone: "", email: "", facebook: "", instagram: "", map_url: "" })
  })
})
