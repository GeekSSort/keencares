import { DEFAULT_DISPLAY, normalizeDisplay } from "../display-settings"

describe("normalizeDisplay", () => {
  it("is OFF when nothing is stored", () => {
    expect(normalizeDisplay(undefined)).toEqual(DEFAULT_DISPLAY)
    expect(normalizeDisplay(null)).toEqual({ discount_pill: false })
    expect(normalizeDisplay({})).toEqual({ discount_pill: false })
  })
  it("is ON only for an explicit true", () => {
    expect(normalizeDisplay({ discount_pill: true })).toEqual({ discount_pill: true })
    for (const odd of ["true", 1, "yes", {}, [], null, undefined, "on"]) expect(normalizeDisplay({ discount_pill: odd }).discount_pill).toBe(false)
  })
  it("ignores a wrong shape and keeps only the known key", () => {
    expect(normalizeDisplay("on")).toEqual({ discount_pill: false })
    expect(normalizeDisplay(42)).toEqual({ discount_pill: false })
    expect(normalizeDisplay({ discount_pill: true, other: 1 })).toEqual({ discount_pill: true })
  })
})
