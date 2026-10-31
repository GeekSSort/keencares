import { readAll } from "../order-feed"

/** A fake table of n rows, served the way the query graph serves it: skip and take. */
const table = (n: number) => { const rows = Array.from({ length: n }, (_, i) => i); let calls = 0; return { calls: () => calls, page: async (skip: number, take: number) => { calls++; return rows.slice(skip, skip + take) } } }

describe("readAll", () => {
  it("returns every row, in order, however many pages that takes", async () => {
    const t = table(25_321)
    const all = await readAll(t.page)
    expect(all).toHaveLength(25_321)
    expect(all[0]).toBe(0)
    expect(all[25_320]).toBe(25_320)
    expect(new Set(all).size).toBe(25_321)
  })

  it("is not cut at 5,000 or 10,000 rows, the caps it replaces", async () => {
    expect(await readAll(table(10_001).page)).toHaveLength(10_001)
    expect(await readAll(table(20_001).page)).toHaveLength(20_001)
  })

  it("handles an empty list, one short page and an exact multiple of the page size", async () => {
    expect(await readAll(table(0).page)).toEqual([])
    expect(await readAll(table(7).page, { pageSize: 10 })).toHaveLength(7)
    const t = table(30)
    expect(await readAll(t.page, { pageSize: 10 })).toHaveLength(30)
    expect(t.calls()).toBe(4) // the empty fourth page is what says there is nothing more
  })

  it("throws, and never returns a partial list, when there are more rows than the ceiling", async () => {
    await expect(readAll(table(1_500).page, { pageSize: 100, max: 1_000 })).rejects.toThrow(/More than 1000 orders/)
  })
})

describe("no silent caps on orders", () => {
  // Reading orders with `take: 5000` stops quietly at the cap. Lists of orders go through readOrders(); single-order
  // lookups (by id, display id or phone) and `take: 1`/small previews are fine.
  it("no query reads a list of orders with a take of 100 or more outside order-feed.ts", () => {
    const fs = require("node:fs") as typeof import("node:fs")
    const path = require("node:path") as typeof import("node:path")
    const src = path.resolve(__dirname, "../..")
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (path.join(d, e.name) === path.join(src, "admin") || e.name === "__tests__" || e.name === "migrations" ? [] : walk(path.join(d, e.name))) : /\.ts$/.test(e.name) ? [path.join(d, e.name)] : []))
    const files = walk(src)
    expect(files.length).toBeGreaterThan(100) // the scan really found the source files
    const offenders = files.filter((f) => !f.endsWith("order-feed.ts")).flatMap((f) => {
      const text = fs.readFileSync(f, "utf8")
      return [...text.matchAll(/entity: "order"[\s\S]{0,700}?take: ?(\d{3,})/g)].map((m) => `${path.relative(src, f)} (take: ${m[1]})`)
    })
    expect(offenders).toEqual([])
  })
})
