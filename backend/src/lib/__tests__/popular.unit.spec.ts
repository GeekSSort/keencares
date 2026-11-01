import { popularParams, popularProductIds } from "../popular"

describe("popular products", () => {
  it("keeps the request to sane values", () => {
    expect(popularParams({})).toEqual({ days: 14, limit: 24 })
    expect(popularParams({ days: "7", limit: "10" })).toEqual({ days: 7, limit: 10 })
    expect(popularParams({ days: 99999, limit: 9999 })).toEqual({ days: 365, limit: 60 })
    expect(popularParams({ days: -5, limit: 0 })).toEqual({ days: 1, limit: 1 })
    expect(popularParams({ days: "abc", limit: undefined })).toEqual({ days: 14, limit: 24 })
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
