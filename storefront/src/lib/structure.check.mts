// run: node --experimental-strip-types src/lib/structure.check.mts   (from storefront/)
/**
 * The shape of the storefront, as a check (the backend's twin is backend/src/lib/__tests__/layering.unit.spec.ts):
 *   lib/      is data and rules. It never imports modules/ or app/.
 *   modules/  is the UI. It never imports app/.
 * No import cycles, and no file longer than MAX_LINES. Type-only imports count too: a type lib needs belongs in lib.
 */
import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const SRC = fileURLToPath(new URL("../", import.meta.url))
const MAX_LINES = 600
// still to be split. Take a file off this list once it is short enough; never add one
const BIG_FILES = ["modules/kc-checkout/checkout-form.tsx"]

const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/")
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p) : /\.tsx?$/.test(e.name) ? [p] : []
  })

const resolveImport = (from: string, spec: string) => {
  const alias = spec.match(/^@(lib|modules)\/(.*)$/)
  if (!alias && !spec.startsWith(".")) return null
  const base = alias ? path.join(SRC, alias[1], alias[2]) : path.resolve(path.dirname(from), spec)
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((x) => base + x).find((f) => /\.tsx?$/.test(f) && existsSync(f) && statSync(f).isFile()) ?? null
}

const text = new Map(walk(SRC).map((f) => [f, readFileSync(f, "utf8")]))
const graph = new Map<string, Set<string>>()
for (const [f, code] of text) {
  const out = new Set<string>()
  // import / export ... from "x", a bare import "x", and import("x")
  for (const m of code.matchAll(/^\s*(?:import|export)\b[^"'`;]*?from\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/gm)) {
    const to = resolveImport(f, m[1] ?? m[2] ?? m[3])
    if (to) out.add(to)
  }
  graph.set(f, out)
}
const edges = [...graph].flatMap(([a, tos]) => [...tos].map((b) => [rel(a), rel(b)]))

// the scan really found the source, so the checks below cannot pass by finding nothing
assert.ok(text.size > 200 && edges.length > 500, `only ${text.size} files and ${edges.length} imports found`)

const crossing = (from: string, to: RegExp) => edges.filter(([a, b]) => a.startsWith(from) && to.test(b)).map(([a, b]) => `${a} -> ${b}`)
assert.deepEqual(crossing("lib/", /^(modules|app)\//), [], "lib/ must not import modules/ or app/: move the shared part into lib/")
assert.deepEqual(crossing("modules/", /^app\//), [], "modules/ must not import app/")

// a cycle is a file met again while still on the path that led to it
const cycles: string[] = []
const done = new Set<string>()
const trail: string[] = []
const visit = (f: string) => {
  if (done.has(f)) return
  const at = trail.indexOf(f)
  if (at >= 0) return void cycles.push([...trail.slice(at), f].map(rel).join(" -> "))
  trail.push(f)
  for (const to of graph.get(f) ?? []) visit(to)
  trail.pop()
  done.add(f)
}
for (const f of graph.keys()) visit(f)
assert.deepEqual(cycles, [], "import cycles")

const lines = (f: string) => text.get(f)!.split("\n").length
const long = [...text.keys()].filter((f) => lines(f) > MAX_LINES).map(rel)
assert.deepEqual(long.filter((f) => !BIG_FILES.includes(f)), [], `longer than ${MAX_LINES} lines: split it`)
assert.deepEqual(BIG_FILES.filter((f) => !long.includes(f)), [], "short enough now (or gone): take it off BIG_FILES")

console.log("structure: all checks passed")
