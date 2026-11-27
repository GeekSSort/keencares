import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/**
 * Automatic sales (a price-list sale on chosen products, no code) and the courier settings page, through the
 * admin API. The sale is checked where customers and staff meet the price: the Store API (product cards, product
 * page, bag) and the till. It makes its own product, so imported sale prices do not get in the way, and deletes
 * everything it made.
 */
test.describe.configure({ mode: "serial" })

const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }
const title = `E2E sale ${Date.now().toString(36)}`
let product = ""
let variant = ""
let sale = ""

/** What the shop charges for the test product, and the crossed-out price, from the Store API. */
async function storePrice(request: APIRequestContext) {
  const store = { "x-publishable-api-key": ENV.publishableKey }
  const { regions } = await ok(await request.get("/store/regions", { headers: store }))
  const region = regions.find((r: any) => r.currency_code === "bdt")
  const { products } = await ok(await request.get("/store/products", { headers: store, params: { id: product, region_id: region.id, fields: "*variants.calculated_price" } }))
  const p = products[0].variants[0].calculated_price
  return { now: Number(p.calculated_amount), was: Number(p.original_amount) }
}
/** The price the till rings the test product up at. */
const tillPrice = async (request: APIRequestContext) =>
  (await ok(await request.get(`/admin/kc/counter/items?q=${encodeURIComponent(title)}`))).items.find((i: any) => i.variant_id === variant).price as number

test.describe("Automatic sales", () => {
  test("setup: a product at ৳300 with no sale price", async ({ request }) => {
    const made = await ok(await request.post("/admin/kc/products", { data: { title, price: 300, cost: 150, quantity: 20 } }))
    product = made.product_id; variant = made.variant_id
    expect(await storePrice(request)).toEqual({ now: 300, was: 300 })
  })

  test("10% off shows as ৳270 with ৳300 crossed out, on the shop and at the till", async ({ request }) => {
    const created = await ok(await request.post("/admin/kc/sales", { data: { name: title, kind: "percentage", amount: 10, scope: "products", ids: [product], ends_at: new Date(Date.now() + 86_400_000).toISOString() } }))
    sale = created.sale.id
    await expect.poll(() => storePrice(request)).toEqual({ now: 270, was: 300 })
    expect(await tillPrice(request)).toBe(270)
    const listed = (await ok(await request.get("/admin/kc/sales"))).sales.find((s: any) => s.id === sale)
    expect(listed, "the sale is on the Discount codes page").toBeTruthy()
  })

  test("switching it off puts the price back; switching it on brings the sale back", async ({ request }) => {
    await ok(await request.post(`/admin/kc/sales/${sale}`, { data: { on: false } }))
    await expect.poll(() => storePrice(request)).toEqual({ now: 300, was: 300 })
    await ok(await request.post(`/admin/kc/sales/${sale}`, { data: { on: true } }))
    await expect.poll(() => storePrice(request)).toEqual({ now: 270, was: 300 })
  })

  test("৳25 off takes exactly ৳25 off", async ({ request }) => {
    await ok(await request.post(`/admin/kc/sales/${sale}`, { data: { kind: "fixed", amount: 25 } }))
    await expect.poll(() => storePrice(request)).toEqual({ now: 275, was: 300 })
  })

  test("a new selling price on Inventory carries the sale along", async ({ request }) => {
    await ok(await request.post("/admin/kc/counter/price", { data: { variant_id: variant, price: 400 } }))
    await expect.poll(() => storePrice(request)).toEqual({ now: 375, was: 400 })
    expect(await tillPrice(request)).toBe(375)
  })

  test("a sale that starts tomorrow does not change today's price", async ({ request }) => {
    const tomorrow = new Date(Date.now() + 86_400_000)
    await ok(await request.post(`/admin/kc/sales/${sale}`, { data: { starts_at: tomorrow.toISOString(), ends_at: new Date(tomorrow.getTime() + 86_400_000).toISOString() } }))
    await expect.poll(() => storePrice(request)).toEqual({ now: 400, was: 400 })
  })

  test("refuses a sale that ends before it starts, or more than 90% off", async ({ request }) => {
    const now = Date.now()
    const bad = [
      { name: title, kind: "percentage", amount: 10, scope: "products", ids: [product], starts_at: new Date(now + 2 * 86_400_000).toISOString(), ends_at: new Date(now + 86_400_000).toISOString() },
      { name: title, kind: "percentage", amount: 95, scope: "products", ids: [product] },
      { name: title, kind: "percentage", amount: 10, scope: "category", ids: [] },
    ]
    for (const data of bad) expect((await request.post("/admin/kc/sales", { data })).status(), JSON.stringify(data)).toBe(400)
  })

  test("clean up: delete the sale and the product; the price is the regular one again", async ({ request }) => {
    if (sale) await ok(await request.delete(`/admin/kc/sales/${sale}`))
    expect((await ok(await request.get("/admin/kc/sales"))).sales.some((s: any) => s.id === sale)).toBeFalsy()
    expect(await storePrice(request)).toEqual({ now: 400, was: 400 })
    if (product) await ok(await request.delete(`/admin/products/${product}`))
  })
})

test.describe("Courier settings", () => {
  // never switches a courier off: the order desk specs book Steadfast, Pathao and CarryBee at the same time
  test("shows where each key comes from and never sends a secret back", async ({ request }) => {
    const { couriers } = await ok(await request.get("/admin/kc/couriers"))
    for (const name of ["steadfast", "pathao", "carrybee"]) {
      const c = couriers[name]
      expect(c, name).toBeTruthy()
      for (const [key, f] of Object.entries<any>(c.fields)) {
        expect(["saved", "env", "none"], `${name}.${key}`).toContain(f.source)
        if (f.secret) expect(f.value ?? "", `${name}.${key} must not come back`).toBe("")
      }
    }
  })

  test("a saved value wins over .env, the connection test uses it, and clearing goes back to .env", async ({ request }) => {
    test.skip(!ENV.mocks, "talks to the courier, so it only runs against the mock gateways (E2E_MOCKS=1)")
    await ok(await request.post("/admin/kc/couriers", { data: { courier: "pathao", on: true, values: { store_id: "4321" } } }))
    let { couriers } = await ok(await request.get("/admin/kc/couriers"))
    expect(couriers.pathao.fields.store_id).toMatchObject({ source: "saved", value: "4321" })
    for (const courier of ["pathao", "steadfast", "carrybee"]) {
      const t = await ok(await request.post("/admin/kc/couriers/check", { data: { courier } }))
      expect(t.ok, `${courier}: ${t.message}`).toBeTruthy()
    }
    await ok(await request.post("/admin/kc/couriers", { data: { courier: "pathao", on: true, clear: true } }))
    ;({ couriers } = await ok(await request.get("/admin/kc/couriers")))
    expect(couriers.pathao.saved).toBeFalsy()
    expect(couriers.pathao.fields.store_id.source).not.toBe("saved")
  })
})
