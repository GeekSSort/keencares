import fs from "node:fs"
import path from "node:path"
import { graphAll, readRows } from "../read-all"

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${String(i).padStart(6, "0")}` }))

describe("readRows / graphAll read every row, not the first N", () => {
  it("readRows pages past 10,000 rows (the old take: 10000 stopped silently)", async () => {
    const all = rows(12_345)
    expect(await readRows(async (skip, take) => all.slice(skip, skip + take))).toHaveLength(12_345)
  })
  it("readRows handles exact multiples of the page and nothing at all", async () => {
    expect(await readRows(async (skip, take) => rows(3000).slice(skip, skip + take))).toHaveLength(3000)
    expect(await readRows(async () => [])).toEqual([])
  })
  it("readRows throws past its ceiling instead of returning part of the list", async () => {
    await expect(readRows(async (skip, take) => rows(5000).slice(skip, skip + take), 3000)).rejects.toThrow(/More than 3000 rows/)
  })
  it("graphAll pages a query.graph call, ordered by id, and returns { data } like graph", async () => {
    const all = rows(7_300)
    const seen: { skip: number; take: number; order: unknown }[] = []
    const query = { graph: async (a: any) => { seen.push({ skip: a.pagination.skip, take: a.pagination.take, order: a.pagination.order }); return { data: all.slice(a.pagination.skip, a.pagination.skip + a.pagination.take) } } }
    const { data } = await graphAll(query, { entity: "variant", fields: ["id"], filters: { manage_inventory: true } })
    expect(data).toHaveLength(7_300)
    expect(seen.map((s) => s.skip)).toEqual([0, 1000, 2000, 3000, 4000, 5000, 6000, 7000])
    expect(seen[0].order).toEqual({ id: "ASC" })
  })
})

describe("no bulk read stops silently at a fixed cap", () => {
  const SRC = path.join(__dirname, "../..")
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "node_modules" || e.name === "__tests__" || e.name === "admin" ? [] : walk(path.join(dir, e.name))) : e.name.endsWith(".ts") ? [path.join(dir, e.name)] : []))
  // the reads that are still capped, on purpose or waiting for their own change; a NEW one fails this test
  const ALLOWED = new Set([
    "lib/read-all.ts", "lib/order-feed.ts", // their comments name the cap they replaced
    "scripts/seed-blog.ts", "scripts/tidy-descriptions.ts", // one-off scripts
    "lib/crm.ts", // the CRM's products and contact rows (fixed in its own change)
    "modules/analytics/service.ts", // a time window of events
  ])
  it("take: 2000 / 3000 / 5000 / 10000 / 20000 appear only where listed", () => {
    const hits: string[] = []
    for (const file of walk(SRC)) {
      const rel = path.relative(SRC, file)
      if (ALLOWED.has(rel)) continue
      fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => { if (/take: ?(2000|3000|5000|10000|20000)\b/.test(line)) hits.push(`${rel}:${i + 1}`) })
    }
    expect(hits).toEqual([])
  })
})
