import { CHECKLIST } from "../../admin/lib/page-checklist"
import { pageDetails, PAGE_DETAIL_KEYS } from "../page-checklist"

describe("pageDetails", () => {
  it("is 0 of 8 for a product with nothing filled in", () => {
    for (const m of [undefined, null, {}]) expect(pageDetails(m)).toEqual({ done: 0, total: 8 })
  })
  it("counts benefits only from two lines, ignores blanks, counts the rest", () => {
    expect(pageDetails({ kc_highlights: "One" }).done).toBe(0)
    expect(pageDetails({ kc_highlights: "One\n\nTwo", kc_how_to_use: "Daily", kc_warnings: "  ", kc_origin: "USA" })).toEqual({ done: 3, total: 8 })
  })
  it("is complete when all eight are filled", () => {
    const all = Object.fromEntries(PAGE_DETAIL_KEYS.map((k) => [k, k === "kc_highlights" ? "a\nb" : "x"]))
    expect(pageDetails(all)).toEqual({ done: 8, total: 8 })
  })
  // the admin keeps its own copy of the list (it never imports the server): the two must name the same fields with the same rules
  it("matches the admin's checklist", () => {
    expect(PAGE_DETAIL_KEYS).toEqual(CHECKLIST.map((i) => i.key))
    expect(CHECKLIST.map((i) => i.minLines ?? 1)).toEqual([2, 1, 1, 1, 1, 1, 1, 1])
  })
})
