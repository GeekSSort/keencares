import { adHandle, cleanPacks, cleanPoints, cleanSections, freeAdHandle, leadIsQuiet, pageResults, pieceDeal, publicAdPage, recentSameOrder } from "../ad-pages"

// the ad page shows its pack prices with a copy of pieceDeal (storefront/src/lib/util/ad-page.ts); loaded with require, like shelf-drift
// eslint-disable-next-line @typescript-eslint/no-require-imports
const webDeal = require("../../../../storefront/src/lib/util/ad-page").pieceDeal as typeof pieceDeal

describe("ad pages", () => {
  it("gives a Bangla headline the product's address", () => {
    expect(adHandle("বাচ্চার নরম ত্বকের জন্য লোশন", "kodomo-baby-lotion-180ml")).toBe("kodomo-baby-lotion-180ml")
    expect(adHandle("বাচ্চার লোশন")).toBe("page")
    expect(adHandle("Café Honey!", "x")).toBe("cafe-honey")
  })

  it("shows the same pack price the order is charged (storefront copy)", () => {
    for (const regular of [0, 99, 400, 650, 1234.5])
      for (const qty of [1, 2, 3, 7, 10])
        for (const price of [null, 0, 1, 333, 1000, 1190, 5000])
          expect(webDeal({ qty, price, label: null }, regular)).toBe(pieceDeal({ qty, price, label: null }, regular))
  })

  it("makes an address from the headline, and a free one", () => {
    expect(adHandle("Pure Sundarban Honey!")).toBe("pure-sundarban-honey")
    expect(adHandle("খাঁটি মধু")).toBe("page")
    expect(freeAdHandle("honey", ["honey", "honey-2"])).toBe("honey-3")
    expect(freeAdHandle("honey", [])).toBe("honey")
  })

  it("cleans the packs: 1 to 10 pieces, one per size, at most 4, smallest first", () => {
    expect(cleanPacks([{ qty: 3, price: 1500 }, { qty: 1, price: "" }, { qty: 3, price: 1 }, { qty: 0 }, { qty: 11 }, { qty: 2, price: -5, label: "  Best value  " }])).toEqual([
      { qty: 1, price: null, label: null },
      { qty: 2, price: null, label: "Best value" },
      { qty: 3, price: 1500, label: null },
    ])
    expect(cleanPacks(null)).toEqual([{ qty: 1, price: null, label: null }])
    expect(cleanPacks([1, 2, 3, 4, 5].map((qty) => ({ qty })))).toHaveLength(4)
  })

  it("shares a pack price per piece in whole taka, never above the normal price", () => {
    expect(pieceDeal({ qty: 2, price: 1190, label: null }, 650)).toBe(595)
    expect(pieceDeal({ qty: 3, price: 1000, label: null }, 400)).toBe(333)
    // dearer than buying them one by one, or no price: the shop's own price applies
    expect(pieceDeal({ qty: 2, price: 1400, label: null }, 650)).toBeNull()
    expect(pieceDeal({ qty: 2, price: null, label: null }, 650)).toBeNull()
    expect(pieceDeal({ qty: 2, price: 1000, label: null }, 0)).toBeNull()
  })

  it("cleans points and sections", () => {
    expect(cleanPoints("  One \n\nTwo\n")).toEqual(["One", "Two"])
    expect(cleanPoints(Array.from({ length: 12 }, (_, i) => `p${i}`))).toHaveLength(8)
    expect(cleanSections(["faq", "nonsense", "reviews"])).toEqual(["reviews", "faq"])
  })

  it("lists a lead only once it has been quiet for 10 minutes", () => {
    const now = Date.parse("2026-12-15T10:00:00Z")
    expect(leadIsQuiet("2026-12-15T09:55:00Z", now)).toBe(false)
    expect(leadIsQuiet("2026-12-15T09:49:00Z", now)).toBe(true)
  })

  it("finds the same number's order of the same product within a day, not a cancelled or older one", () => {
    const now = Date.parse("2026-12-15T10:00:00Z")
    const o = (id: string, at: string, extra: any = {}) => ({ id, display_id: Number(id), created_at: at, status: "pending", metadata: { kc_phone: "01712345678" }, items: [{ product_id: "prod_1" }], ...extra })
    expect(recentSameOrder([o("1", "2026-12-15T08:00:00Z")], "01712345678", "prod_1", now)?.display_id).toBe(1)
    expect(recentSameOrder([o("1", "2026-12-13T08:00:00Z")], "01712345678", "prod_1", now)).toBeNull()
    expect(recentSameOrder([o("1", "2026-12-15T08:00:00Z", { status: "canceled" })], "01712345678", "prod_1", now)).toBeNull()
    expect(recentSameOrder([o("1", "2026-12-15T08:00:00Z")], "01811111111", "prod_1", now)).toBeNull()
    expect(recentSameOrder([o("1", "2026-12-15T08:00:00Z")], "01712345678", "prod_2", now)).toBeNull()
    // the phone on the address counts too
    expect(recentSameOrder([o("2", "2026-12-15T08:00:00Z", { metadata: {}, shipping_address: { phone: "01712345678" } })], "01712345678", "prod_1", now)?.id).toBe("2")
  })

  it("counts orders and sales per page, leaving out cancelled ones", () => {
    const r = pageResults([
      { id: "a", total: 1190, metadata: { kc_ad_page: "adpg_1" } },
      { id: "b", total: 650, metadata: { kc_ad_page: "adpg_1", kc_confirmation: "cancelled" } },
      { id: "c", total: 500, metadata: {} },
      { id: "d", total: 700, metadata: { kc_ad_page: "adpg_2" } },
    ])
    expect(r).toEqual({ adpg_1: { orders: 1, sales: 1190 }, adpg_2: { orders: 1, sales: 700 } })
  })

  it("sends shoppers the page without its counters, with standard sections when none were chosen", () => {
    const p = publicAdPage({ id: "adpg_1", title: "Honey", handle: "honey", subline: null, product_id: "prod_1", variant_id: null, image: null, video_url: null, points: null, packs: null, sections: null, lang: "xx", active: true, visits: 99 })
    expect(p).not.toHaveProperty("visits")
    expect(p.packs).toEqual([{ qty: 1, price: null, label: null }])
    expect(p.sections).toEqual(["how_to_use", "reviews", "faq"])
    expect(p.lang).toBe("bn")
  })
})
