import fs from "node:fs"
import path from "node:path"

/**
 * The shape of the backend, as tests: no import cycles, who may import whom, no module that everything leans on, no
 * file that has grown past what one person can hold in their head. Built from the real imports of every file in
 * backend/src, so it fails the day a change breaks the structure and says which file did it.
 *
 *   modules/*  are self-contained Medusa modules. They may use only the LEAF files below (no container, no other lib).
 *   lib/*      is the shop's logic. It never imports api/ or admin/.
 *   admin/*    is the browser UI. It never imports the server's lib, api, modules, subscribers, jobs or scripts.
 */
const SRC = path.resolve(__dirname, "../..")
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/")

// files with no container and no shop logic in them: safe for a module to import. Each may import only from this set.
const LEAVES = ["lib/phone.ts", "lib/dates.ts", "lib/urls.ts", "lib/taka.ts", "lib/tokens.ts", "lib/double-payment.ts", "lib/telegram.ts", "lib/http-timeout.ts"]
// ponytail: everything needs the shop's data module and the audit log, so these two are imported by ~40 files each on purpose
const WELL_KNOWN = ["lib/kc-service.ts", "lib/activity.ts"]
const MAX_IMPORTERS = 30
const MAX_LINES = 600
// admin pages still being split; they may exceed MAX_LINES until then
const BIG_PAGES = ["admin/routes/dashboard/page.tsx", "admin/routes/counter/page.tsx"]

const SKIP = /(^|\/)(node_modules|migrations|__tests__)(\/|$)/
const walk = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name)
    if (SKIP.test(rel(p))) return []
    return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : []
  })

const files = walk(SRC)
const EXT = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
const resolveImport = (from: string, spec: string) => {
  if (!spec.startsWith(".")) return null
  const base = path.resolve(path.dirname(from), spec)
  for (const x of EXT) {
    const f = base + x
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return f
  }
  return null
}
const graph = new Map<string, Set<string>>()
for (const f of files) {
  const text = fs.readFileSync(f, "utf8")
  const out = new Set<string>()
  for (const m of text.matchAll(/(?:import|export)[^"'`;]*?from\s*["']([^"']+)["']/g)) { const r = resolveImport(f, m[1]); if (r) out.add(r) }
  for (const m of text.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) { const r = resolveImport(f, m[1]); if (r) out.add(r) }
  graph.set(f, out)
}
const edges = [...graph].flatMap(([from, tos]) => [...tos].map((to) => [rel(from), rel(to)] as const))

describe("backend structure", () => {
  it("the scan really found the source (so the checks below cannot pass by finding nothing)", () => {
    expect(files.length).toBeGreaterThan(200)
    expect(edges.length).toBeGreaterThan(500)
  })

  it("has no import cycles", () => {
    let idx = 0
    const stack: string[] = [], on = new Set<string>(), ix = new Map<string, number>(), low = new Map<string, number>(), cycles: string[][] = []
    const visit = (v: string) => {
      ix.set(v, idx); low.set(v, idx); idx++; stack.push(v); on.add(v)
      for (const w of graph.get(v) || []) {
        if (!ix.has(w)) { visit(w); low.set(v, Math.min(low.get(v)!, low.get(w)!)) } else if (on.has(w)) low.set(v, Math.min(low.get(v)!, ix.get(w)!))
      }
      if (low.get(v) === ix.get(v)) {
        const comp: string[] = []
        let w: string
        do { w = stack.pop()!; on.delete(w); comp.push(rel(w)) } while (w !== v)
        if (comp.length > 1) cycles.push(comp)
      }
    }
    for (const v of graph.keys()) if (!ix.has(v)) visit(v)
    expect(cycles).toEqual([])
  })

  it("lib never imports api or admin", () => {
    expect(edges.filter(([a, b]) => a.startsWith("lib/") && /^(api|admin)\//.test(b)).map(([a, b]) => `${a} -> ${b}`)).toEqual([])
  })

  it("modules import only the leaf files, never the container-aware lib, api or admin", () => {
    const bad = edges.filter(([a, b]) => a.startsWith("modules/") && /^(lib|api|admin|subscribers|jobs|scripts)\//.test(b) && !LEAVES.includes(b))
    expect(bad.map(([a, b]) => `${a} -> ${b}`)).toEqual([])
  })

  it("the leaf files import only other leaf files", () => {
    for (const leaf of LEAVES) expect(fs.existsSync(path.join(SRC, leaf))).toBe(true)
    const bad = edges.filter(([a, b]) => LEAVES.includes(a) && !LEAVES.includes(b))
    expect(bad.map(([a, b]) => `${a} -> ${b}`)).toEqual([])
  })

  it("the browser UI never imports the server's code", () => {
    const server = /^(lib|api|modules|subscribers|jobs|scripts|workflows|links)\//
    expect(edges.filter(([a, b]) => a.startsWith("admin/") && server.test(b)).map(([a, b]) => `${a} -> ${b}`)).toEqual([])
  })

  it(`no backend file is imported by more than ${MAX_IMPORTERS} others (the admin UI's own helpers are outside this rule)`, () => {
    const count = new Map<string, number>()
    for (const [a, b] of edges) if (!b.startsWith("admin/") && a !== b) count.set(b, (count.get(b) || 0) + 1)
    const busy = [...count].filter(([b, n]) => n > MAX_IMPORTERS && !WELL_KNOWN.includes(b)).map(([b, n]) => `${b} (${n})`)
    expect(busy).toEqual([])
  })

  it(`no source file is longer than ${MAX_LINES} lines`, () => {
    const long = files.filter((f) => !BIG_PAGES.includes(rel(f))).map((f) => [rel(f), fs.readFileSync(f, "utf8").split("\n").length] as const).filter(([, n]) => n > MAX_LINES)
    expect(long.map(([f, n]) => `${f} (${n})`)).toEqual([])
  })
})
