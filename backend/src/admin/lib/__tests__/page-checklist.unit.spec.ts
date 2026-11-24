import { CHECKLIST, isDone, progress } from "../page-checklist"

describe("page checklist", () => {
  it("lists the nine details the product page shows, the description first", () => {
    expect(CHECKLIST.map((i) => i.key)).toEqual(["description", "kc_highlights", "kc_how_to_use", "kc_ingredients", "kc_who", "kc_warnings", "kc_origin", "kc_net_qty", "kc_batch"])
    expect(CHECKLIST.filter((i) => i.field === "description")).toHaveLength(1)
  })
  it("is empty for a product with no details", () => {
    for (const m of [undefined, null, {}]) {
      const p = progress(m)
      expect(p.done).toBe(0)
      expect(p.total).toBe(9)
      expect(p.missing).toHaveLength(9)
    }
  })
  it("reads 'About this product' from the description, not from the metadata", () => {
    const about = CHECKLIST[0]
    expect(isDone(about, {}, "Vitamin C tablets.")).toBe(true)
    expect(isDone(about, {}, "   ")).toBe(false)
    expect(isDone(about, { description: "in metadata is ignored" }, "")).toBe(false)
  })
  it("counts benefits only from two lines, as the benefit cards need", () => {
    const benefits = CHECKLIST.find((i) => i.key === "kc_highlights")!
    expect(isDone(benefits, { kc_highlights: "One" })).toBe(false)
    expect(isDone(benefits, { kc_highlights: "One\n\n  \nTwo" })).toBe(true)
  })
  it("ignores blank text and counts the rest", () => {
    const p = progress({ kc_how_to_use: "Take 1 daily", kc_warnings: "   ", kc_origin: "USA", kc_batch: "" }, "A short text")
    expect(p.done).toBe(3)
    expect(p.missing.map((i) => i.key)).not.toContain("kc_origin")
    expect(p.missing.map((i) => i.key)).not.toContain("description")
    expect(p.missing.map((i) => i.key)).toContain("kc_warnings")
  })
})
