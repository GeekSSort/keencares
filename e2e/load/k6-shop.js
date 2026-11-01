// k6 load test for the shop. READ-ONLY: it only browses (pages and Store API reads), so it creates no cart, order,
// OTP or SMS. Run it against a production build (`next build && next start -p 8001`), not `next dev`.
//
//   k6 run -e KEY=<publishable key> e2e/load/k6-shop.js                      # load: ramps to 60 users
//   k6 run -e KEY=... -e MODE=smoke e2e/load/k6-shop.js                      # 1 user, 20 s: does the script work
//   k6 run -e KEY=... -e MODE=stress e2e/load/k6-shop.js                     # ramps to 150 users
//   k6 run -e SHOP=http://localhost:8001 -e API=http://localhost:9000 ...    # other targets
//
// KEY is NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY from storefront/.env.local.
import http from "k6/http"
import { check, group, sleep } from "k6"

const SHOP = __ENV.SHOP || "http://localhost:8001"
const API = __ENV.API || "http://localhost:9000"
const KEY = __ENV.KEY || ""
const MODE = __ENV.MODE || "load"
const CC = __ENV.COUNTRY || "bd"

const stages = {
  smoke: [{ duration: "20s", target: 1 }],
  load: [
    { duration: "20s", target: 10 },
    { duration: "30s", target: 30 },
    { duration: "60s", target: 30 },
    { duration: "30s", target: 60 },
    { duration: "60s", target: 60 },
    { duration: "20s", target: 0 },
  ],
  stress: [
    { duration: "30s", target: 30 },
    { duration: "30s", target: 80 },
    { duration: "60s", target: 80 },
    { duration: "30s", target: 150 },
    { duration: "60s", target: 150 },
    { duration: "30s", target: 0 },
  ],
}

export const options = {
  stages: stages[MODE],
  gracefulRampDown: "15s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
    // pages are rendered on the server; the API answers from the database
    "http_req_duration{kind:page}": ["p(95)<1500"],
    "http_req_duration{kind:api}": ["p(95)<800"],
    "http_req_duration{page:home}": ["p(95)<1500"],
    "http_req_duration{page:product}": ["p(95)<1500"],
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max"],
}

const apiHeaders = { headers: { "x-publishable-api-key": KEY } }

export function setup() {
  if (!KEY) throw new Error("Pass -e KEY=<NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY>")
  const r = http.get(`${API}/store/products?limit=60&fields=handle`, apiHeaders)
  if (r.status !== 200) throw new Error(`Store API returned ${r.status}; is the backend up?`)
  return { handles: r.json("products").map((p) => p.handle) }
}

const page = (name, url) => {
  const r = http.get(url, { tags: { kind: "page", page: name }, redirects: 3 })
  check(r, { [`${name} is 200`]: (x) => x.status === 200, [`${name} has html`]: (x) => (x.body || "").includes("</html>") })
  return r
}
const api = (name, url) => {
  const r = http.get(url, { ...apiHeaders, tags: { kind: "api", page: name } })
  check(r, { [`${name} is 200`]: (x) => x.status === 200 })
  return r
}
const think = () => sleep(1 + Math.random() * 2)

export default function (data) {
  const pick = data.handles[Math.floor(Math.random() * data.handles.length)]
  group("browse", () => {
    page("home", `${SHOP}/${CC}`)
    think()
    page("store", `${SHOP}/${CC}/store`)
    think()
    if (Math.random() < 0.5) {
      page("category", `${SHOP}/${CC}/categories/supplements`)
      think()
    }
    page("product", `${SHOP}/${CC}/products/${pick}`)
    think()
  })
  group("api", () => {
    api("api-products", `${API}/store/products?limit=12&fields=handle,title,*variants`)
    api("api-search", `${API}/store/products?q=vitamin&limit=8&fields=handle,title`)
    api("api-categories", `${API}/store/product-categories?limit=20`)
  })
  think()
}
