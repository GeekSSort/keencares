import { CHECKLIST } from "../../admin/lib/page-checklist"
import { pageDetails, PAGE_DETAIL_KEYS } from "../page-checklist"

describe("pageDetails", () => {
  it("is 0 of 9 for a product with nothing filled in", () => {
    for (const m of [undefined, null, {}]) expect(pageDetails(m)).toEqual({ done: 0, total: 9 })
  })
  it("counts the description, and benefits only from two lines, ignoring blanks", () => {
    expect(pageDetails({}, "A short text")).toEqual({ done: 1, total: 9 })
    expect(pageDetails({ kc_highlights: "One" }).done).toBe(0)
    expect(pageDetails({ kc_highlights: "One\n\nTwo", kc_how_to_use: "Daily", kc_warnings: "  ", kc_origin: "USA" }, "About")).toEqual({ done: 4, total: 9 })
  })
  it("is complete when all nine are filled", () => {
    const all = Object.fromEntries(PAGE_DETAIL_KEYS.map((k) => [k, k === "kc_highlights" ? "a\nb" : "x"]))
    expect(pageDetails(all, "About")).toEqual({ done: 9, total: 9 })
  })
  // the admin keeps its own copy of the list (it never imports the server): the two must name the same fields with the same rules
  it("matches the admin's checklist", () => {
    expect(PAGE_DETAIL_KEYS).toEqual(CHECKLIST.map((i) => i.key))
    expect(CHECKLIST.map((i) => i.minLines ?? 1)).toEqual([1, 2, 1, 1, 1, 1, 1, 1, 1])
  })
})
