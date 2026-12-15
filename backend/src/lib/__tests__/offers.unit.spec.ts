import { cleanIds, freeHandle, offerHandle, offerState, publicOffer } from "../offers"

const NOW = new Date("2026-12-15T12:00:00Z").getTime()

describe("offer pages", () => {
  it("is live, scheduled, ended or off by its switch and dates", () => {
    expect(offerState({ active: true, starts_at: null, ends_at: null }, NOW)).toBe("live")
    expect(offerState({ active: false, starts_at: null, ends_at: null }, NOW)).toBe("off")
    expect(offerState({ active: true, starts_at: "2026-12-20T00:00:00Z", ends_at: null }, NOW)).toBe("scheduled")
    expect(offerState({ active: true, starts_at: null, ends_at: "2026-12-14T00:00:00Z" }, NOW)).toBe("ended")
    expect(offerState({ active: true, starts_at: "2026-12-01T00:00:00Z", ends_at: "2026-12-31T00:00:00Z" }, NOW)).toBe("live")
    // switched off wins over dates
    expect(offerState({ active: false, starts_at: null, ends_at: "2026-12-14T00:00:00Z" }, NOW)).toBe("off")
  })

  it("makes a web address from the title", () => {
    expect(offerHandle("Eid Sale 2026!")).toBe("eid-sale-2026")
    expect(offerHandle("  Winter -- Care  ")).toBe("winter-care")
    expect(offerHandle("Crème brûlée")).toBe("creme-brulee")
    expect(offerHandle("ঈদ অফার")).toBe("offer")
    expect(offerHandle("a".repeat(100)).length).toBeLessThanOrEqual(60)
  })

  it("never gives two pages the same address", () => {
    expect(freeHandle("eid-sale", [])).toBe("eid-sale")
    expect(freeHandle("eid-sale", ["eid-sale"])).toBe("eid-sale-2")
    expect(freeHandle("eid-sale", ["eid-sale", "eid-sale-2"])).toBe("eid-sale-3")
  })

  it("keeps the chosen order and drops repeats and junk", () => {
    expect(cleanIds(["b", "a", "b", "", 3, null, "c"])).toEqual(["b", "a", "c"])
    expect(cleanIds(null)).toEqual([])
    expect(cleanIds(Array.from({ length: 400 }, (_, i) => `p${i}`))).toHaveLength(300)
  })

  it("shows the shop what it needs", () => {
    const o = publicOffer({ id: "offr_1", title: "Eid", handle: "eid", intro: null, image: null, product_ids: ["p1", "p1"], category_id: null, in_menu: true, active: true, starts_at: null, ends_at: null })
    expect(o).toMatchObject({ title: "Eid", handle: "eid", product_ids: ["p1"], state: "live", ends_at: null })
    expect(o).not.toHaveProperty("id")
  })
})
