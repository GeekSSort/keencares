import { SEARCH_SHOWN, firstOf } from "../counter-catalogue"

describe("firstOf: a name search shows 8 and says when there are more", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => i)
  it("shows 8", () => expect(SEARCH_SHOWN).toBe(8))
  it("fewer than 8 matches: all of them, nothing more", () => expect(firstOf(rows(5), 8)).toEqual({ rows: [0, 1, 2, 3, 4], more: false }))
  it("exactly 8: all of them, nothing more", () => expect(firstOf(rows(8), 8)).toEqual({ rows: rows(8), more: false }))
  it("a 9th row (the extra one asked for) means more: the first 8 are shown and the till says so", () => {
    const r = firstOf(rows(9), 8)
    expect(r.rows).toHaveLength(8)
    expect(r.more).toBe(true)
  })
  it("no matches", () => expect(firstOf([], 8)).toEqual({ rows: [], more: false }))
})
