import { popularParams, popularProductIds } from "../popular"

describe("popular products", () => {
  it("keeps the request to sane values", () => {
    expect(popularParams({})).toEqual({ days: 14, limit: 24 })
    expect(popularParams({ days: "7", limit: "10" })).toEqual({ days: 7, limit: 10 })
    expect(popularParams({ days: 99999, limit: 9999 })).toEqual({ days: 365, limit: 60 })
    expect(popularParams({ days: -5, limit: 0 })).toEqual({ days: 1, limit: 1 })
    expect(popularParams({ days: "abc", limit: undefined })).toEqual({ days: 14, limit: 24 })
  })

  it("takes category ids, and nothing that is not one", () => {
    expect(popularParams({ category: "pcat_B,pcat_A" }).categories).toEqual(["pcat_A", "pcat_B"])
    expect(popularParams({ category: ["pcat_A", "x'); drop table product;--"] }).categories).toEqual(["pcat_A"])
    expect(popularParams({ category: "" }).categories).toBeUndefined()
  })

  it("narrows the query to the categories and keeps each set apart", async () => {
    const asked: { sql: string; bindings?: unknown[] }[] = []
    const db: any = Object.assign(() => ({}), { raw: async (sql: string, bindings?: unknown[]) => { asked.push({ sql, bindings }); return { rows: [] } } })
    const t0 = Date.UTC(2026, 11, 1)
    await popularProductIds(db, { days: 90, limit: 3, categories: ["pcat_A", "pcat_B"] }, t0)
    await popularProductIds(db, { days: 90, limit: 3, categories: ["pcat_C"] }, t0)
    await popularProductIds(db, { days: 90, limit: 3 }, t0)
    expect(asked).toHaveLength(3)
    expect(asked[0].sql).toContain("pcp.product_category_id in (?, ?)")
    expect(asked[0].bindings).toEqual([90, "pcat_A", "pcat_B", 3])
    expect(asked[2].sql).not.toContain("product_category_product")
    expect(asked[2].bindings).toEqual([90, 3])
  })

  it("asks the database once for ten minutes, per window", async () => {
    let calls = 0
    const db: any = Object.assign(() => ({}), { raw: async () => { calls++; return { rows: [{ product_id: "a" }, { product_id: "b" }] } } })
    const t0 = Date.UTC(2026, 10, 1)
    expect(await popularProductIds(db, { days: 3, limit: 5 }, t0)).toEqual(["a", "b"])
    await popularProductIds(db, { days: 3, limit: 5 }, t0 + 5 * 60_000)
    expect(calls).toBe(1)
    await popularProductIds(db, { days: 3, limit: 5 }, t0 + 11 * 60_000)
    await popularProductIds(db, { days: 30, limit: 5 }, t0)
    expect(calls).toBe(3)
  })
})
