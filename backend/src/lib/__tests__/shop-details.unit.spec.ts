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
    const input = { phone: "call us", email: "contact", facebook: "javascript:alert(1)", instagram: "keencares", youtube: "ftp://x.com/a", map_url: "https://a b.com" }
    expect(shopDetailProblems(input).sort()).toEqual(["email", "facebook", "instagram", "map_url", "phone", "youtube"])
    expect(normalizeShopDetails(input)).toMatchObject({ phone: "", email: "", facebook: "", instagram: "", youtube: "", map_url: "" })
  })
  it("takes what a phone keyboard types: Bangla digits, a capital Https", () => {
    const input = { phone: "০১৭১১-০০০০০০", whatsapp: "+৮৮০১৭১১০০০০০০", facebook: "Https://facebook.com/keencares", instagram: "HTTP://WWW.INSTAGRAM.COM/keencares", youtube: "youtube.com?x=1" }
    expect(shopDetailProblems(input)).toEqual([])
    expect(normalizeShopDetails(input)).toMatchObject({ phone: "01711-000000", whatsapp: "+8801711000000", facebook: "https://facebook.com/keencares", instagram: "https://WWW.INSTAGRAM.COM/keencares", youtube: "https://youtube.com?x=1" })
  })
  it("adds https to a link pasted without it", () => {
    const input = { facebook: "facebook.com/keencares", instagram: "www.instagram.com/keencares/", youtube: "http://youtube.com/@keencares", tiktok: "https://www.tiktok.com/@keencares" }
    expect(shopDetailProblems(input)).toEqual([])
    expect(normalizeShopDetails(input)).toMatchObject({
      facebook: "https://facebook.com/keencares", instagram: "https://www.instagram.com/keencares/",
      youtube: "https://youtube.com/@keencares", tiktok: "https://www.tiktok.com/@keencares",
    })
  })
})
