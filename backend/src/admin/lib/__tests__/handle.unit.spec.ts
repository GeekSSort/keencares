import { handleFor } from "../handle"

describe("handleFor", () => {
  it("makes a lower case web address with single dashes", () => {
    expect(handleFor("Vitamins", "x")).toBe("vitamins")
    expect(handleFor("Vitamins & Minerals", "x")).toBe("vitamins-minerals")
    expect(handleFor("  Baby   Care!! ", "x")).toBe("baby-care")
    expect(handleFor("Omega-3 (Fish Oil)", "x")).toBe("omega-3-fish-oil")
  })
  it("drops accents", () => {
    expect(handleFor("Crème & Soin", "x")).toBe("creme-soin")
  })
  it("uses the fallback when the name has no Latin letters or digits", () => {
    expect(handleFor("ভিটামিন", "sub-abc")).toBe("sub-abc")
    expect(handleFor("!!!", "sub-abc")).toBe("sub-abc")
    expect(handleFor("", "sub-abc")).toBe("sub-abc")
  })
  it("keeps a Latin part of a mixed name", () => {
    expect(handleFor("ভিটামিন C", "sub-abc")).toBe("c")
  })
  it("is at most 60 characters and never ends in a dash", () => {
    const h = handleFor("a".repeat(59) + " b" + "c".repeat(20), "x")
    expect(h.length).toBeLessThanOrEqual(60)
    expect(h.endsWith("-")).toBe(false)
  })
})
