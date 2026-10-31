import fs from "node:fs"
import path from "node:path"

/**
 * Upgrade check: every icon the admin imports from @medusajs/icons must still exist. A Medusa release that
 * renames or removes one shows up here, in seconds, instead of as a broken admin build.
 */
const ADMIN = path.resolve(__dirname, "../../admin")
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []))

describe("icons the admin uses", () => {
  const used = new Map<string, string[]>()
  for (const f of files(ADMIN)) {
    for (const m of fs.readFileSync(f, "utf8").matchAll(/import\s*\{([^}]+)\}\s*from\s*"@medusajs\/icons"/g)) {
      for (const raw of m[1].split(",")) {
        const name = raw.trim().split(/\s+as\s+/)[0]
        if (name) used.set(name, [...(used.get(name) || []), path.relative(ADMIN, f)])
      }
    }
  }

  it("finds the icons in use (so the scan itself cannot silently break)", () => {
    expect(used.size).toBeGreaterThan(10)
  })

  it("all still exist in @medusajs/icons", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const icons = require("@medusajs/icons") as Record<string, unknown>
    const missing = [...used].filter(([name]) => !icons[name]).map(([name, where]) => `${name} (${where[0]})`)
    expect(missing).toEqual([])
  })
})
