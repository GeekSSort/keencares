import { cleanDescription, validGtin } from "../feed-text"

describe("feed text", () => {
  it("drops the writer's scaffolding the way the storefront does", () => {
    expect(cleanDescription("Title Nicorette Freshmint 4mg Gum | Keencares Helps you quit smoking.")).toBe("Helps you quit smoking.")
    expect(cleanDescription("Strong bones. Keywords Included: vitamin d3 price in bangladesh")).toBe("Strong bones.")
    expect(cleanDescription("Good cream. Specifications Attribute Details Size 50 g")).toBe("Good cream.")
    expect(cleanDescription(null)).toBe("")
  })
  it("accepts only a genuine GTIN", () => {
    expect(validGtin("4006381333931")).toBe("4006381333931") // EAN-13 with a correct check digit
    expect(validGtin("4006381333932")).toBe("") // wrong check digit
    expect(validGtin("200000000008")).toBe("") // the shop's own label (prefix 2)
    expect(validGtin("12345")).toBe("")
    expect(validGtin(null, "abc", "4006381333931")).toBe("4006381333931") // the first genuine one wins
  })
})
