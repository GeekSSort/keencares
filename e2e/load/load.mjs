#!/usr/bin/env node
/**
 * Local load test for the KeenCares storefront and Store API. No dependencies (Node 20+ fetch).
 *
 *   node load/load.mjs                         # 20 virtual users for 30s against both apps
 *   node load/load.mjs --vus 50 --duration 60  # heavier
 *   node load/load.mjs --target api            # only the Store API   (or: --target storefront)
 *   node load/load.mjs --stages 5,20,50        # ramp: run each user count for --duration seconds
 *
 * READ-ONLY by design: it never adds to a bag, places an order, or asks for an OTP, so it creates
 * no data and sends no SMS. Numbers from a laptop running `next dev` say little about the VPS:
 * run it against a production build (`next build && next start`) for anything you plan to quote.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > -1 ? process.argv[i + 1] : fallback
}
const readEnv = (file) =>
  Object.fromEntries(
    (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "")
      .split("\n")
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]])
  )
const env = { ...readEnv(path.join(here, "..", "..", "storefront", ".env.local")), ...readEnv(path.join(here, "..", ".env")), ...process.env }

const STOREFRONT = arg("storefront", env.E2E_STOREFRONT_URL || "http://localhost:8000")
const BACKEND = arg("backend", env.E2E_BACKEND_URL || "http://localhost:9000")
const COUNTRY = env.E2E_COUNTRY || "bd"
const KEY = env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""
const DURATION = Number(arg("duration", 30))
const TARGET = arg("target", "all")
const STAGES = String(arg("stages", arg("vus", 20))).split(",").map(Number)
// thresholds: the run exits 1 when any scenario breaks them
const MAX_ERROR_RATE = Number(arg("max-errors", 0.01))
const MAX_P95_MS = Number(arg("max-p95", 2000))

const api = (p) => ({ url: BACKEND + p, headers: { "x-publishable-api-key": KEY } })
const web = (p) => ({ url: `${STOREFRONT}/${COUNTRY}${p}`, web: true })

async function discover() {
  const res = await fetch(BACKEND + "/store/products?limit=20&fields=handle,id", { headers: { "x-publishable-api-key": KEY } })
  if (!res.ok) throw new Error(`Store API not reachable (${res.status}) - is the backend up and the publishable key in storefront/.env.local?`)
  const { products } = await res.json()
  const cats = await (await fetch(BACKEND + "/store/product-categories?limit=20&fields=handle", { headers: { "x-publishable-api-key": KEY } })).json()
  const regions = await (await fetch(BACKEND + "/store/regions", { headers: { "x-publishable-api-key": KEY } })).json()
  return { products, categories: cats.product_categories.map((c) => c.handle), region: regions.regions?.[0]?.id }
}

// what the storefront asks Medusa for when it reads 100 products (its full field list), and the same page from the fast route
const FULL_FIELDS = encodeURIComponent("*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,*variants.images,+metadata,+tags,*collection,*categories")

const pick = (list) => list[Math.floor(Math.random() * list.length)]

function scenarios({ products, categories, region }) {
  const all = [
    { name: "web  home", target: "storefront", weight: 4, req: () => web("") },
    { name: "web  category", target: "storefront", weight: 3, req: () => web(`/categories/${pick(categories)}`) },
    { name: "web  product", target: "storefront", weight: 5, req: () => web(`/products/${pick(products).handle}`) },
    { name: "web  search", target: "storefront", weight: 2, req: () => web(`/store?q=${pick(["vitamin", "cream", "baby", "calcium", "oil"])}`) },
    { name: "web  info page", target: "storefront", weight: 1, req: () => web(pick(["/faq", "/delivery", "/about"])) },
    { name: "api  product list", target: "api", weight: 4, req: () => api("/store/products?limit=12&fields=handle,title,thumbnail") },
    { name: "api  product by handle", target: "api", weight: 5, req: () => api(`/store/products?handle=${pick(products).handle}`) },
    { name: "api  list 100, full fields (/store/products)", target: "api", weight: 2, req: () => api(`/store/products?limit=100&region_id=${region}&fields=${FULL_FIELDS}`) },
    { name: "api  list 100 (/store/fast-products)", target: "api", weight: 2, req: () => api(`/store/fast-products?limit=100&region_id=${region}`) },
    { name: "api  categories", target: "api", weight: 2, req: () => api("/store/product-categories?limit=50") },
    { name: "api  regions", target: "api", weight: 1, req: () => api("/store/regions") },
    { name: "api  review summary", target: "api", weight: 2, req: () => api(`/store/reviews/summary?product_id=${pick(products).id}`) },
  ]
  return all.filter((s) => TARGET === "all" || s.target === TARGET)
}

/** One virtual user: its own cookie (the storefront redirects first-time visitors to set one). */
async function virtualUser(list, until, record) {
  const wheel = list.flatMap((s) => Array(s.weight).fill(s))
  let cookie = ""
  while (Date.now() < until) {
    const s = pick(wheel)
    const r = s.req()
    const started = performance.now()
    let ok = false
    let status = 0
    try {
      let res = await fetch(r.url, { headers: { ...(r.headers || {}), ...(cookie ? { cookie } : {}) }, redirect: "manual" })
      if (r.web && res.status >= 300 && res.status < 400) {
        const set = res.headers.get("set-cookie")
        if (set) cookie = set.split(";")[0]
        await res.arrayBuffer()
        res = await fetch(new URL(res.headers.get("location") || r.url, r.url), { headers: cookie ? { cookie } : {}, redirect: "manual" })
      }
      status = res.status
      await res.arrayBuffer() // include the body in the timing
      ok = status >= 200 && status < 400
    } catch {
      status = 0
    }
    record(s.name, performance.now() - started, ok, status)
  }
}

const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : 0)

async function stage(vus, list) {
  const stats = new Map()
  const record = (name, ms, ok, status) => {
    const s = stats.get(name) || { times: [], errors: 0, statuses: {} }
    s.times.push(ms)
    if (!ok) {
      s.errors++
      s.statuses[status] = (s.statuses[status] || 0) + 1
    }
    stats.set(name, s)
  }
  const started = Date.now()
  await Promise.all(Array.from({ length: vus }, () => virtualUser(list, started + DURATION * 1000, record)))
  const seconds = (Date.now() - started) / 1000

  const rows = [...stats.entries()].sort().map(([name, s]) => {
    const t = s.times.sort((a, b) => a - b)
    return {
      scenario: name,
      requests: t.length,
      rps: +(t.length / seconds).toFixed(1),
      "errors %": +((s.errors / t.length) * 100).toFixed(2),
      "p50 ms": Math.round(pct(t, 50)),
      "p95 ms": Math.round(pct(t, 95)),
      "p99 ms": Math.round(pct(t, 99)),
      "max ms": Math.round(t[t.length - 1]),
      "failed statuses": Object.keys(s.statuses).length ? JSON.stringify(s.statuses) : "",
    }
  })
  const total = rows.reduce((n, r) => n + r.requests, 0)
  console.log(`\n=== ${vus} virtual users for ${DURATION}s  ->  ${total} requests, ${(total / seconds).toFixed(1)} req/s overall`)
  console.table(rows)
  return { vus, seconds: +seconds.toFixed(1), total, rows }
}

const data = await discover()
const list = scenarios(data)
console.log(`Load test: ${TARGET}  storefront=${STOREFRONT}  backend=${BACKEND}`)
console.log(`Thresholds: p95 <= ${MAX_P95_MS} ms, errors <= ${MAX_ERROR_RATE * 100}%`)
const results = []
for (const vus of STAGES) results.push(await stage(vus, list))

const broken = results.flatMap((r) => r.rows.filter((x) => x["p95 ms"] > MAX_P95_MS || x["errors %"] / 100 > MAX_ERROR_RATE).map((x) => `${r.vus} VUs: ${x.scenario} (p95 ${x["p95 ms"]} ms, errors ${x["errors %"]}%)`))
const out = path.join(here, "results")
fs.mkdirSync(out, { recursive: true })
const file = path.join(out, `load-${new Date().toISOString().replace(/[:.]/g, "-")}.json`)
fs.writeFileSync(file, JSON.stringify({ storefront: STOREFRONT, backend: BACKEND, durationPerStage: DURATION, thresholds: { MAX_P95_MS, MAX_ERROR_RATE }, results, broken }, null, 2))
console.log(`\nSaved ${path.relative(process.cwd(), file)}`)
if (broken.length) {
  console.log("\nTHRESHOLDS BROKEN:\n  " + broken.join("\n  "))
  process.exit(1)
}
console.log("\nAll scenarios within thresholds.")
