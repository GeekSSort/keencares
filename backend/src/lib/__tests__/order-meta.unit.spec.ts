import fs from "node:fs"
import path from "node:path"
import { KNOWN_KC_NAMES, metaOf } from "../order-meta"

/**
 * A misspelt metadata key does not fail: it reads as empty. This lists every `kc_` name in the source and fails on one
 * that is not in the registry (lib/order-meta.ts), so `kc_confirmaton` is caught the day it is written.
 */
const ROOT = path.resolve(__dirname, "../../../..")
const DIRS = ["backend/src", "storefront/src", "app/src", "desktop"].map((d) => path.join(ROOT, d))
// model files name database tables (kc_expense, ...), not metadata keys
const SKIP = /(node_modules|migrations|__tests__|\.next|\.medusa|order-meta\.ts$|dist|modules\/[a-z-]+\/models\/)/
const walk = (d: string): string[] => {
  if (!fs.existsSync(d)) return []
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name)
    if (SKIP.test(p)) return []
    return e.isDirectory() ? walk(p) : /\.(ts|tsx|js|mjs)$/.test(e.name) ? [p] : []
  })
}
const known = new Set<string>(Object.values(KNOWN_KC_NAMES).flat())

describe("kc_ names", () => {
  const files = DIRS.flatMap(walk)
  it("the scan really finds the source (so the check below cannot pass by finding nothing)", () => {
    expect(files.length).toBeGreaterThan(300)
  })

  it("every kc_ name in the source is in the registry", () => {
    const unknown = new Map<string, string>()
    for (const f of files) {
      for (const m of fs.readFileSync(f, "utf8").matchAll(/\bkc_[a-z][a-z0-9_]*[a-z0-9]\b/g)) {
        if (!known.has(m[0]) && !unknown.has(m[0])) unknown.set(m[0], path.relative(ROOT, f))
      }
    }
    expect([...unknown].map(([name, file]) => `${name} (${file})`)).toEqual([])
  })

  it("lists each name once", () => {
    const all = Object.values(KNOWN_KC_NAMES).flat()
    expect(all.length).toBe(new Set(all).size)
  })
})

describe("metaOf", () => {
  it("gives typed access and never throws on a missing or empty metadata", () => {
    expect(metaOf(null)).toEqual({})
    expect(metaOf({ metadata: null })).toEqual({})
    expect(metaOf({ metadata: { kc_confirmation: "confirmed", kc_counter_parts: { cash: 100 } } }).kc_counter_parts?.cash).toBe(100)
  })
})
