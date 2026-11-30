import { readFileSync } from "node:fs"
import { join } from "node:path"
import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect, requireMocks } from "../../fixtures"
import { ENV } from "../../config/env"
import { uniquePhone } from "../../config/test-data"
import { buyableProducts } from "../../utils/store-api"

/**
 * One bag must never be paid twice. bKash takes the money only when the server executes, so a second charge is
 * stopped outright; SSLCommerz takes it on its own page, so a second page is never opened for a paid bag, and a
 * bag paid twice anyway (two tabs at once) is reported to the owner. Runs against the mock gateways only.
 */
test.describe.configure({ mode: "serial" })
const store = { "x-publishable-api-key": ENV.publishableKey }
const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }
const mockLog = async (request: APIRequestContext, path: string) => (await ok(await request.get(`${ENV.mocksUrl}/_log`, { params: { path } }))) as any[]

/** A bag ready to pay with `provider`: one product, an address, delivery and a payment session. */
async function bagFor(request: APIRequestContext, provider: string) {
  const [p] = await buyableProducts(request, 1)
  const { products } = await ok(await request.get(`${ENV.backend}/store/products`, { headers: store, params: { handle: p.handle, fields: "*variants" } }))
  const { regions } = await ok(await request.get(`${ENV.backend}/store/regions`, { headers: store }))
  const region = regions.find((r: any) => r.currency_code === "bdt")
  const providers = (await ok(await request.get(`${ENV.backend}/store/payment-providers`, { headers: store, params: { region_id: region.id } }))).payment_providers.map((x: any) => x.id)
  test.skip(!providers.includes(provider), `${provider} is not enabled for the region (e2e/run.sh turns it on against the mocks)`)
  const phone = uniquePhone()
  const address = { first_name: "Double", last_name: "Pay", address_1: "House 1, Road 2", city: "Dhaka City", province: "Dhaka", country_code: "bd", phone, postal_code: "1207" }
  const { cart } = await ok(await request.post(`${ENV.backend}/store/carts`, { headers: store, data: { region_id: region.id, email: `${phone}@phone.invalid`, shipping_address: address, billing_address: address, items: [{ variant_id: products[0].variants[0].id, quantity: 1 }] } }))
  const { shipping_options } = await ok(await request.get(`${ENV.backend}/store/shipping-options`, { headers: store, params: { cart_id: cart.id } }))
  await ok(await request.post(`${ENV.backend}/store/carts/${cart.id}/shipping-methods`, { headers: store, data: { option_id: shipping_options[0].id } }))
  const { payment_collection } = await ok(await request.post(`${ENV.backend}/store/payment-collections`, { headers: store, data: { cart_id: cart.id } }))
  await ok(await request.post(`${ENV.backend}/store/payment-collections/${payment_collection.id}/payment-sessions`, { headers: store, data: { provider_id: provider } }))
  return cart.id as string
}
/** Starts paying: the gateway page, or (for a bag already paid) the order page. */
const startPaying = async (request: APIRequestContext, gateway: "bkash" | "sslcommerz", cartId: string) =>
  (await ok(await request.post(`${ENV.backend}/store/payments/${gateway}`, { headers: store, data: { cart_id: cartId } }))).url as string
/** Where a response sends the browser next (without following it). */
const nextStop = async (r: APIResponse) => r.headers().location || ""
const orderFor = async (request: APIRequestContext, cartId: string) =>
  (await ok(await request.get(`${ENV.backend}/store/carts/${cartId}`, { headers: store, params: { fields: "completed_at" } }).catch(() => null as any) ?? { cart: {} })).cart?.completed_at

test.describe("Paying twice for one bag", () => {
  test.beforeEach(requireMocks)

  test("bKash: an older payment page cannot charge once a newer one was started, and a paid bag is never charged again", async ({ request }) => {
    const cartId = await bagFor(request, "pp_bkash_bkash")
    // two payment pages for one bag (two tabs, or Pay pressed twice)
    const first = new URL(await startPaying(request, "bkash", cartId)).searchParams.get("paymentID")!
    const second = new URL(await startPaying(request, "bkash", cartId)).searchParams.get("paymentID")!
    expect(first).not.toBe(second)
    const approve = (id: string) => request.get(`${ENV.mocksUrl}/bkash/pay`, { params: { paymentID: id, go: "1" }, maxRedirects: 0 })
    const backTo = async (id: string) => request.get(await nextStop(await approve(id)), { maxRedirects: 0 })

    // the customer approves the older page: nothing is executed, so no money is taken
    const old = await backTo(first)
    expect(await nextStop(old)).toMatch(/payment_error=.*replaced/i)
    // the newer page pays and places the order
    const paid = await backTo(second)
    expect(await nextStop(paid)).toMatch(/\/checkout\/complete\?order=order_/)
    // the callback arriving again (reload, double click) lands on the same order without executing again
    const again = await request.get((await approve(second)).headers().location!, { maxRedirects: 0 })
    expect(await nextStop(again)).toBe(await nextStop(paid))

    const executed = (await mockLog(request, "/bkash/checkout/execute")).map((e) => e.body?.paymentID)
    expect(executed.filter((id) => id === first), "the replaced payment was never executed").toHaveLength(0)
    expect(executed.filter((id) => id === second), "the paying payment was executed once").toHaveLength(1)
  })

  test("bKash: a bag changed after the payment page was opened is not charged", async ({ request }) => {
    const cartId = await bagFor(request, "pp_bkash_bkash")
    const paymentID = new URL(await startPaying(request, "bkash", cartId)).searchParams.get("paymentID")!
    // the bag grows in another tab after the payment page was opened for the old total
    const { cart } = await ok(await request.get(`${ENV.backend}/store/carts/${cartId}`, { headers: store, params: { fields: "*items" } }))
    await ok(await request.post(`${ENV.backend}/store/carts/${cartId}/line-items`, { headers: store, data: { variant_id: cart.items[0].variant_id, quantity: 1 } }))
    // the customer approves the old page: nothing is charged and no order is placed. (Medusa drops the bag's payment session when the bag
    // changes, so the return fails at "choose the payment method again"; the route's own amount check is the second guard for a session
    // that survives a change.)
    const approved = await request.get(`${ENV.mocksUrl}/bkash/pay`, { params: { paymentID, go: "1" }, maxRedirects: 0 })
    const back = await request.get(await nextStop(approved), { maxRedirects: 0 })
    expect(await nextStop(back)).toMatch(/\/checkout\?step=payment&payment_error=/)
    const executed = (await mockLog(request, "/bkash/checkout/execute")).map((e) => e.body?.paymentID)
    expect(executed.filter((id) => id === paymentID), "the old page was never executed").toHaveLength(0)
    expect(await orderFor(request, cartId)).toBeFalsy()
  })

  test("SSLCommerz: a bag already paid is not sent to a second payment page", async ({ request }) => {
    const cartId = await bagFor(request, "pp_sslcommerz_sslcommerz")
    const page = await startPaying(request, "sslcommerz", cartId)
    const tranId = new URL(page).searchParams.get("tran_id")!
    // paid on the gateway, but the order is not placed yet (the browser never came back, no IPN yet)
    expect((await request.get(`${ENV.mocksUrl}/ssl/pay`, { params: { tran_id: tranId, go: "1", noipn: "1" } })).ok()).toBeTruthy()
    expect(await orderFor(request, cartId)).toBeFalsy()
    // the customer presses Pay again: no new page, the order is placed with the payment already taken
    const next = await startPaying(request, "sslcommerz", cartId)
    expect(next).toMatch(/\/checkout\/complete\?order=order_/)
    const inits = (await mockLog(request, "/ssl/gwprocess/v4/api.php")).filter((e) => e.body?.tran_id === tranId)
    expect(inits, "only the first payment page was opened").toHaveLength(1)
  })

  test("SSLCommerz: a bag paid on two pages at once is reported to the owner", async ({ request }) => {
    const cartId = await bagFor(request, "pp_sslcommerz_sslcommerz")
    const tranId = new URL(await startPaying(request, "sslcommerz", cartId)).searchParams.get("tran_id")!
    // two tabs opened the page before either paid; both are paid (the mock posts each IPN to the backend)
    expect((await request.get(`${ENV.mocksUrl}/ssl/pay`, { params: { tran_id: tranId, go: "1" } })).ok()).toBeTruthy()
    expect((await request.get(`${ENV.mocksUrl}/ssl/pay`, { params: { tran_id: tranId, go: "1" } })).ok()).toBeTruthy()
    // the owner hears about it (Telegram is blank in the test stack, so the message is written to the log)
    const log = join(__dirname, "../../.stack/dev.log")
    await expect.poll(() => readFileSync(log, "utf8").split("\n").filter((l) => l.includes("Paid twice") && l.includes(cartId)).length, { timeout: 30_000 }).toBe(1)
  })
})

test.describe("A gateway address acts only on the bag it names", () => {
  test.beforeEach(requireMocks)

  const completedAt = async (request: APIRequestContext, cartId: string) =>
    (await ok(await request.get(`${ENV.backend}/store/carts/${cartId}`, { headers: store, params: { fields: "id,completed_at" } }))).cart.completed_at ?? null

  test("the SSLCommerz return does not finish a bag that is paying another way", async ({ request }) => {
    const cartId = await bagFor(request, "pp_system_default")
    const back = await request.get(`${ENV.backend}/payments/sslcommerz/return`, { params: { cart_id: cartId, result: "success" }, maxRedirects: 0 })
    expect(await nextStop(back)).toMatch(/payment_error=/)
    expect(await completedAt(request, cartId), "no order was placed for the bag").toBeNull()
  })

  for (const [name, query] of [
    ["no cart id", ""],
    ["an empty cart id", "&cart_id="],
    ["two cart ids", "&cart_id=cart_a&cart_id=cart_b"],
    ["a filter instead of an id", "&cart_id%5B%24ne%5D=x"],
  ] as const) {
    test(`a return with ${name} is refused`, async ({ request }) => {
      for (const path of ["sslcommerz/return?result=success", "bkash/return?status=success&paymentID=x"]) {
        const back = await request.get(`${ENV.backend}/payments/${path}${query}`, { maxRedirects: 0 })
        expect(await nextStop(back), path).toMatch(/payment_error=/)
      }
    })
  }

  test("starting a payment needs a real cart id", async ({ request }) => {
    for (const gateway of ["bkash", "sslcommerz"]) {
      for (const data of [{}, { cart_id: "" }, { cart_id: { $ne: "x" } }, { cart_id: ["cart_a", "cart_b"] }]) {
        const r = await request.post(`${ENV.backend}/store/payments/${gateway}`, { headers: store, data })
        expect(r.status(), `${gateway} ${JSON.stringify(data)}`).toBe(400)
        expect((await r.json()).message).toBe("Cart id is required")
      }
    }
  })
})
