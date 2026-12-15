import { AD_MAX_QTY, adHandle, cleanBlocks, cleanGallery, cleanPacks, cleanPic, cleanTestimonials, cleanPoints, cleanSections, freeAdHandle, leadIsQuiet, orderPack, packDeal, pageResults, publicAdPage, recentSameOrder } from "../ad-pages"

// the ad page shows its pack prices with a copy of packDeal (storefront/src/lib/util/ad-page.ts); loaded with require, like shelf-drift
// eslint-disable-next-line @typescript-eslint/no-require-imports
const webDeal = require("../../../../storefront/src/lib/util/ad-page").packDeal as typeof packDeal
const webMaxQty = require("../../../../storefront/src/lib/util/ad-page").AD_MAX_QTY as number

describe("ad pages", () => {
  it("an order is one of the packs, or any count up to the cap at the normal price", () => {
    const packs = cleanPacks([{ qty: 1 }, { qty: 2, price: 1750, label: "Best value" }, { qty: 3 }])
    expect(orderPack(packs, 2)).toEqual({ qty: 2, price: 1750, label: "Best value" })
    expect(orderPack(packs, "2")).toEqual({ qty: 2, price: 1750, label: "Best value" })
    expect(orderPack(packs, 5)).toEqual({ qty: 5, price: null, label: null })
    expect(orderPack(packs, AD_MAX_QTY)).toEqual({ qty: AD_MAX_QTY, price: null, label: null })
    for (const bad of [0, -1, 2.5, AD_MAX_QTY + 1, "abc", null, undefined]) expect(orderPack(packs, bad)).toBeNull()
    // a count that is not a pack never gets a pack's deal price
    expect(packDeal(orderPack(packs, 4)!, 930)).toBeNull()
    // the page offers the same top count the server accepts
    expect(webMaxQty).toBe(AD_MAX_QTY)
  })


  it("gives a Bangla headline the product's address", () => {
    expect(adHandle("বাচ্চার নরম ত্বকের জন্য লোশন", "kodomo-baby-lotion-180ml")).toBe("kodomo-baby-lotion-180ml")
    expect(adHandle("বাচ্চার লোশন")).toBe("page")
    expect(adHandle("Café Honey!", "x")).toBe("cafe-honey")
  })

  it("shows the same pack price the order is charged (storefront copy)", () => {
    for (const regular of [0, 99, 400, 650, 1234.5])
      for (const qty of [1, 2, 3, 7, 10])
        for (const price of [null, 0, 1, 2, 333, 1000, 1190, 2450, 5000])
          expect(webDeal({ qty, price, label: null }, regular)).toEqual(packDeal({ qty, price, label: null }, regular))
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

  it("charges a pack exactly the price typed, never above the normal price", () => {
    expect(packDeal({ qty: 2, price: 1190, label: null }, 650)).toEqual([{ qty: 2, each: 595 }])
    // does not divide evenly: two lines a taka apart that add up to the typed price
    expect(packDeal({ qty: 3, price: 2450, label: null }, 930)).toEqual([{ qty: 2, each: 817 }, { qty: 1, each: 816 }])
    expect(packDeal({ qty: 3, price: 1000, label: null }, 400)).toEqual([{ qty: 1, each: 334 }, { qty: 2, each: 333 }])
    for (const qty of [1, 2, 3, 4, 7, 10])
      for (const price of [qty, 999, 1001, 2450, 3333]) {
        const parts = packDeal({ qty, price, label: null }, 5000)
        expect(parts?.reduce((t, p) => t + p.qty * p.each, 0)).toBe(price)
        expect(parts?.reduce((t, p) => t + p.qty, 0)).toBe(qty)
      }
    // dearer than (or the same as) buying them one by one, or no price: the shop's own price applies
    expect(packDeal({ qty: 2, price: 1400, label: null }, 650)).toBeNull()
    expect(packDeal({ qty: 2, price: 1300, label: null }, 650)).toBeNull()
    expect(packDeal({ qty: 2, price: null, label: null }, 650)).toBeNull()
    expect(packDeal({ qty: 2, price: 1000, label: null }, 0)).toBeNull()
    expect(packDeal({ qty: 3, price: 2, label: null }, 650)).toBeNull()
  })

  it("keeps only uploaded pictures, with a size", () => {
    expect(cleanPic({ src: " https://api.x/static/a.jpg ", w: 1080, h: 1920 })).toEqual({ src: "https://api.x/static/a.jpg", w: 1080, h: 1920 })
    expect(cleanPic("https://api.x/b.png")).toEqual({ src: "https://api.x/b.png", w: 1080, h: 1080 })
    expect(cleanPic({ src: "javascript:alert(1)" })).toBeNull()
    expect(cleanPic({ src: "/static/a.jpg" })).toBeNull()
    const pics = Array.from({ length: 15 }, (_, i) => ({ src: `https://api.x/${i}.jpg`, w: 0, h: "x" }))
    expect(cleanGallery([pics[0], pics[0], "nope", ...pics])).toHaveLength(12)
    expect(cleanGallery([pics[0]])[0]).toEqual({ src: "https://api.x/0.jpg", w: 1080, h: 1080 })
  })

  it("drops empty blocks and testimonials, and caps the lists", () => {
    expect(cleanBlocks([{ title: "  Why  ", text: "", image: null }, { title: "", text: " ", image: { src: "bad" } }, null])).toEqual([{ title: "Why", text: "", image: null }])
    expect(cleanBlocks(Array.from({ length: 10 }, () => ({ title: "x" })))).toHaveLength(8)
    expect(cleanTestimonials([{ name: "Rina", text: "" }, { image: { src: "https://api.x/s.png", w: 720, h: 1500 }, name: " Rina ", place: "Mirpur" }, { text: "Good" }])).toEqual([
      { image: { src: "https://api.x/s.png", w: 720, h: 1500 }, name: "Rina", place: "Mirpur", text: "" },
      { image: null, name: "", place: "", text: "Good" },
    ])
    expect(cleanTestimonials("x")).toEqual([])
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
