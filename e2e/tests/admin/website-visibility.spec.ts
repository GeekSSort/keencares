import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"
import { uniquePhone } from "../../config/test-data"

/**
 * Inventory > "On website" switch: a hidden product leaves the website (lists, its page, search, the bag, an order) and stays in Inventory
 * and at the counter. Makes its own product and deletes it at the end.
 */
test.describe.configure({ mode: "serial" })

const title = `E2E hidden ${Date.now().toString(36)}`
const store = { "x-publishable-api-key": ENV.publishableKey }
let variant = ""
let product = ""
let handle = ""
let region = ""
let oldCart = ""
let listed = 0
let order = ""

const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }
const onSite = async (request: APIRequestContext) => (await ok(await request.get(`${ENV.backend}/store/products`, { headers: store, params: { handle } }))).products.length
const inStock = async (request: APIRequestContext, website = "") => (await ok(await request.get(`/admin/kc/stock?q=${encodeURIComponent(title)}${website ? `&website=${website}` : ""}`))).items
const shopCount = async (request: APIRequestContext) => (await ok(await request.get(`${ENV.backend}/store/products`, { headers: store, params: { limit: 1, fields: "id" } }))).count as number
const setVisible = async (request: APIRequestContext, visible: boolean) => ok(await request.post(`/admin/kc/products/${product}/website`, { data: { visible } }))

test.describe("Hide from website", () => {
  test("setup: a product that is on the website, and a bag holding it", async ({ request }) => {
    const made = await ok(await request.post("/admin/kc/products", { data: { title, price: 150, cost: 90, quantity: 20 } }))
    variant = made.variant_id; product = made.product_id; handle = made.handle
    region = (await ok(await request.get(`${ENV.backend}/store/regions`, { headers: store }))).regions.find((r: any) => r.currency_code === "bdt").id
    expect(await onSite(request)).toBe(1)
    listed = await shopCount(request)

    const phone = uniquePhone()
    const address = { first_name: "Hide", last_name: "Check", address_1: "House 1, Road 2", city: "Dhaka City", province: "Dhaka", country_code: "bd", postal_code: "", phone }
    const { cart } = await ok(await request.post(`${ENV.backend}/store/carts`, { headers: store, data: { region_id: region, email: `${phone}@phone.invalid`, shipping_address: address, billing_address: address, items: [{ variant_id: variant, quantity: 1 }] } }))
    const { shipping_options } = await ok(await request.get(`${ENV.backend}/store/shipping-options`, { headers: store, params: { cart_id: cart.id } }))
    await ok(await request.post(`${ENV.backend}/store/carts/${cart.id}/shipping-methods`, { headers: store, data: { option_id: shipping_options[0].id } }))
    const { payment_collection } = await ok(await request.post(`${ENV.backend}/store/payment-collections`, { headers: store, data: { cart_id: cart.id } }))
    await ok(await request.post(`${ENV.backend}/store/payment-collections/${payment_collection.id}/payment-sessions`, { headers: store, data: { provider_id: "pp_system_default" } }))
    oldCart = cart.id
  })

  test("the switch on Inventory hides it: gone from the shop, still on Inventory", async ({ page, request }) => {
    await page.goto("/app/stock")
    await page.getByRole("searchbox", { name: /Search products|পণ্য খুঁজুন/ }).fill(title)
    const toggle = page.getByRole("switch", { name: new RegExp(title) })
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    await expect.poll(() => onSite(request)).toBe(0)
    expect(await shopCount(request), "only this product left the website").toBe(listed - 1)

    const found = await ok(await request.get(`${ENV.backend}/store/products`, { headers: store, params: { q: title } }))
    expect(found.products).toHaveLength(0)
    expect((await request.get(`${ENV.backend}/store/fast-products/${handle}`, { headers: store, params: { region_id: region } })).status()).toBe(404)
    expect((await inStock(request))[0].on_website).toBe(false)
    expect(await inStock(request, "hidden")).toHaveLength(1)
    expect(await inStock(request, "shown")).toHaveLength(0)
  })

  test("it cannot be put in a bag, and a bag filled earlier cannot be ordered", async ({ request }) => {
    const created = await request.post(`${ENV.backend}/store/carts`, { headers: store, data: { region_id: region, items: [{ variant_id: variant, quantity: 1 }] } })
    expect(created.status(), await created.text()).toBe(400)
    const { cart } = await ok(await request.post(`${ENV.backend}/store/carts`, { headers: store, data: { region_id: region } }))
    const added = await request.post(`${ENV.backend}/store/carts/${cart.id}/line-items`, { headers: store, data: { variant_id: variant, quantity: 1 } })
    expect(added.status(), await added.text()).toBe(400)
    const done = await request.post(`${ENV.backend}/store/carts/${oldCart}/complete`, { headers: store })
    const body = await done.text()
    expect(body).not.toMatch(/"type":"order"/)
    expect(body).toMatch(/not sold on the website/)
  })

  test("the counter still sells it", async ({ request }) => {
    const items = await ok(await request.get(`/admin/kc/counter/items?q=${encodeURIComponent(title)}`))
    expect(JSON.stringify(items)).toContain(variant)
    // by card on purpose: other specs run alongside and count the cash in the drawer to the taka
    await ok(await request.post("/admin/kc/counter/sales", { data: { items: [{ variant_id: variant, quantity: 2 }], payment: "card" } }))
    expect((await inStock(request))[0].stocked).toBe(18)
  })

  test("switching it back on shows it again, and the old bag can be ordered", async ({ request }) => {
    expect((await setVisible(request, true)).on_website).toBe(true)
    expect(await onSite(request)).toBe(1)
    const done = await ok(await request.post(`${ENV.backend}/store/carts/${oldCart}/complete`, { headers: store }))
    expect(done.type).toBe("order")
    order = done.order.id
  })

  test("clean up: cancel the order (it reserves a piece) and delete the product", async ({ request }) => {
    if (order) await ok(await request.post(`/admin/orders/${order}/cancel`))
    if (product) expect((await request.delete(`/admin/products/${product}`)).ok()).toBeTruthy()
  })
})
