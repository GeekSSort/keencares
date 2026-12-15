import { BANNER_SLOTS } from "../../../api/admin/kc/banners/validators"
import { ALL_PLACES, OFF_HOME, OTHER_PLACES, PAGE_MAP, SPOTS, drawnAs, hasPhonePicture, placeName, sizeOf } from "../banner-places"

describe("banner places", () => {
  it("names the same places as the API", () => {
    expect([...ALL_PLACES].sort()).toEqual([...BANNER_SLOTS].sort())
  })
  it("draws every place on the home page exactly once, as itself or as the spot it shares", () => {
    const drawn = PAGE_MAP.flatMap((b) => (b.kind === "spot" ? [b.place] : []))
    expect(new Set(drawn).size).toBe(drawn.length)
    for (const p of ALL_PLACES) {
      const d = drawnAs(p)
      if (OFF_HOME.includes(p)) expect(d).toBeNull()
      else if (OTHER_PLACES.includes(p as any)) expect(drawn).not.toContain(p) // the phone app and the menu are not on the drawing
      else expect(drawn).toContain(d)
    }
  })
  it("has a plain name, sentence and count in both languages for every spot", () => {
    for (const [k, s] of Object.entries(SPOTS)) for (const f of [s.name, s.what, s.count]) { expect(f.en.trim()).not.toBe(""); expect(f.bn.trim()).not.toBe(""); void k }
  })
  it("shares one spot between the three places right under Top products", () => {
    expect(drawnAs("after_trending")).toBe("after_best_sellers")
    expect(drawnAs("after_new_arrivals")).toBe("after_best_sellers")
    expect(placeName("after_trending")).toBe(SPOTS.after_best_sellers.name.en)
  })
  it("says so when a place is not on the home page any more", () => {
    expect(placeName("after_reviews")).toBe("Not on the home page any more")
    expect(placeName("after_order_story", "bn")).toBe("হোম পেজে আর নেই")
  })
  it("gives each place its picture size, the wide poster by default", () => {
    expect(sizeOf("strip")).toEqual({ w: 1600, h: 160 })
    expect(sizeOf("deals")).toEqual({ w: 800, h: 800 })
    expect(sizeOf("brands")).toEqual({ w: 1200, h: 520 })
    expect(sizeOf("concerns")).toEqual({ w: 600, h: 600 })
    expect(sizeOf("app")).toEqual({ w: 800, h: 400 })
    expect(sizeOf("slide")).toEqual({ w: 1040, h: 1008 })
    expect(sizeOf("hero")).toEqual({ w: 1600, h: 600 })
    expect(sizeOf("after_hero")).toEqual({ w: 1600, h: 400 })
    expect(sizeOf("after_reviews")).toEqual({ w: 1600, h: 400 })
  })
  it("offers a phone picture only where a wide poster is shown (the brand posters too)", () => {
    for (const p of ["after_hero", "after_categories", "after_best_sellers", "after_trending", "after_shelves", "after_why", "after_faq", "after_blog", "brands", "hero"] as const) expect(hasPhonePicture(p)).toBe(true)
    for (const p of ["strip", "deals", "offers", "concerns", "app", "pill", "slide", "after_reviews"] as const) expect(hasPhonePicture(p)).toBe(false)
  })
})
