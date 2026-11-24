import { CHECKLIST, isDone, progress } from "../page-checklist"

describe("page checklist", () => {
  it("lists the eight details the product page shows", () => {
    expect(CHECKLIST.map((i) => i.key)).toEqual(["kc_highlights", "kc_how_to_use", "kc_ingredients", "kc_who", "kc_warnings", "kc_origin", "kc_net_qty", "kc_batch"])
  })
  it("is empty for a product with no details", () => {
    for (const m of [undefined, null, {}]) {
      const p = progress(m)
      expect(p.done).toBe(0)
      expect(p.total).toBe(8)
      expect(p.missing).toHaveLength(8)
    }
  })
  it("counts benefits only from two lines, as the benefit cards need", () => {
    const benefits = CHECKLIST[0]
    expect(isDone(benefits, { kc_highlights: "One" })).toBe(false)
    expect(isDone(benefits, { kc_highlights: "One\n\n  \nTwo" })).toBe(true)
  })
  it("ignores blank text and counts the rest", () => {
    const p = progress({ kc_how_to_use: "Take 1 daily", kc_warnings: "   ", kc_origin: "USA", kc_batch: "" })
    expect(p.done).toBe(2)
    expect(p.missing.map((i) => i.key)).not.toContain("kc_origin")
    expect(p.missing.map((i) => i.key)).toContain("kc_warnings")
  })
})
