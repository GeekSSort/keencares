import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/**
 * Discount codes made on the admin page, checked where the customer meets them: the bag. "5" as "% off" takes 5%,
 * "5" as "৳ off" takes five taka (a code meant as 5% was saved that way), so the page asks before saving the second.
 */
test.describe.configure({ mode: "serial" })

const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }
const run = Date.now().toString(36).toUpperCase()
const PERCENT = `E2EPCT${run}`
const TAKA = `E2ETK${run}`
const store = { "x-publishable-api-key": ENV.publishableKey }
let product = ""
let variant = ""

/** What a code takes off a bag of two pieces at ৳1,000 each. */
async function takenOff(request: APIRequestContext, code: string) {
  const { regions } = await ok(await request.get("/store/regions", { headers: store }))
  const { cart } = await ok(await request.post("/store/carts", { headers: store, data: { region_id: regions.find((r: any) => r.currency_code === "bdt").id } }))
  await ok(await request.post(`/store/carts/${cart.id}/line-items`, { headers: store, data: { variant_id: variant, quantity: 2 } }))
  const done = await ok(await request.post(`/store/carts/${cart.id}`, { headers: store, data: { promo_codes: [code] } }))
  return Number(done.cart.discount_total)
}

const saved = async (request: APIRequestContext, code: string) => (await ok(await request.get(`/admin/promotions?code=${code}&fields=id,code,*application_method`))).promotions as any[]

test.afterAll(async ({ request }) => {
  for (const code of [PERCENT, TAKA]) for (const p of await saved(request, code)) await request.delete(`/admin/promotions/${p.id}`)
  if (product) await request.delete(`/admin/products/${product}`)
})

test("setup: a product at ৳1,000", async ({ request }) => {
  const made = await ok(await request.post("/admin/kc/products", { data: { title: `E2E code ${run}`, price: 1000, cost: 500, quantity: 20 } }))
  product = made.product_id; variant = made.variant_id
})

test("a 5% code takes 5% off the bag, with no question asked", async ({ adminDiscounts, request }) => {
  await adminDiscounts.open()
  await adminDiscounts.add(PERCENT, 5, "% off")
  await expect.poll(async () => (await saved(request, PERCENT)).length).toBe(1)
  expect(await takenOff(request, PERCENT)).toBe(100)
})

test("a ৳5 code is asked about first; going back saves nothing", async ({ adminDiscounts, request }) => {
  await adminDiscounts.open()
  await adminDiscounts.add(TAKA, 5, "৳ off")
  await expect(adminDiscounts.smallAmountQuestion).toContainText("not 5%")
  await adminDiscounts.smallAmountQuestion.getByRole("button", { name: "Go back" }).click()
  await expect(adminDiscounts.smallAmountQuestion).toBeHidden()
  expect(await saved(request, TAKA)).toHaveLength(0)
})

test("confirmed, it takes five taka; changed to % off on the page, it takes 5%", async ({ adminDiscounts, request }) => {
  await adminDiscounts.open()
  await adminDiscounts.add(TAKA, 5, "৳ off")
  await adminDiscounts.smallAmountQuestion.getByRole("button", { name: /Yes/ }).click()
  await expect.poll(async () => (await saved(request, TAKA)).length).toBe(1)
  expect(await takenOff(request, TAKA)).toBe(5)

  await adminDiscounts.changeKind(TAKA, "% off")
  await expect.poll(async () => (await saved(request, TAKA))[0].application_method.type).toBe("percentage")
  expect(await takenOff(request, TAKA)).toBe(100)
})
