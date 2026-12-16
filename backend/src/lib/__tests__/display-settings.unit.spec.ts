import { DEFAULT_DISPLAY, normalizeDisplay } from "../display-settings"

describe("normalizeDisplay", () => {
  it("is OFF when nothing is stored", () => {
    expect(normalizeDisplay(undefined)).toEqual(DEFAULT_DISPLAY)
    expect(normalizeDisplay(null)).toEqual({ discount_pill: false, hero_image: "", photo_mark: true })
    expect(normalizeDisplay({})).toEqual({ discount_pill: false, hero_image: "", photo_mark: true })
  })
  it("is ON only for an explicit true", () => {
    expect(normalizeDisplay({ discount_pill: true })).toEqual({ discount_pill: true, hero_image: "", photo_mark: true })
    for (const odd of ["true", 1, "yes", {}, [], null, undefined, "on"]) expect(normalizeDisplay({ discount_pill: odd }).discount_pill).toBe(false)
  })
  it("ignores a wrong shape and keeps only the known key", () => {
    expect(normalizeDisplay("on")).toEqual({ discount_pill: false, hero_image: "", photo_mark: true })
    expect(normalizeDisplay(42)).toEqual({ discount_pill: false, hero_image: "", photo_mark: true })
    expect(normalizeDisplay({ discount_pill: true, other: 1 })).toEqual({ discount_pill: true, hero_image: "", photo_mark: true })
  })
})

describe("hero_image", () => {
  it("is empty unless a string is stored, and is trimmed", () => {
    expect(normalizeDisplay({}).hero_image).toBe("")
    for (const odd of [1, true, {}, [], null]) expect(normalizeDisplay({ hero_image: odd }).hero_image).toBe("")
    expect(normalizeDisplay({ hero_image: "  https://x.test/a.png " }).hero_image).toBe("https://x.test/a.png")
  })
})

describe("photo_mark", () => {
  it("is ON unless an explicit false is stored (a shop saved before the setting existed shows the logo)", () => {
    expect(normalizeDisplay({}).photo_mark).toBe(true)
    expect(normalizeDisplay({ discount_pill: true }).photo_mark).toBe(true)
    for (const odd of ["false", 0, "no", null, undefined, {}]) expect(normalizeDisplay({ photo_mark: odd }).photo_mark).toBe(true)
    expect(normalizeDisplay({ photo_mark: false }).photo_mark).toBe(false)
  })
})
