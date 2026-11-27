import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"
import { uniquePhone } from "../../config/test-data"
import { buyableProducts } from "../../utils/store-api"

/**
 * Rules the server enforces for every client, not only the website: an order needs a mobile number; a shopper cannot write the shop's own `kc_`
 * keys into a cart; a phone typed at sign-up is not a verified phone (customers sign in by e-mail, so nothing proves the number is theirs).
 */
const store = { "x-publishable-api-key": ENV.publishableKey }
const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }

async function region(request: APIRequestContext) {
  const { regions } = await ok(await request.get(`${ENV.backend}/store/regions`, { headers: store }))
  return regions.find((r: any) => r.currency_code === "bdt")
}
async function variantOf(request: APIRequestContext, handle: string): Promise<string> {
  const { products } = await ok(await request.get(`${ENV.backend}/store/products`, { headers: store, params: { handle, fields: "*variants" } }))
  return products[0].variants[0].id
}
const address = (phone: string | undefined) => ({ first_name: "Rule", last_name: "Check", address_1: "House 1, Road 2", city: "Dhaka City", province: "Dhaka", country_code: "bd", postal_code: "", ...(phone === undefined ? {} : { phone }) })

test.describe("Order rules at the server", () => {
  test("a cart without a valid mobile number cannot be completed, and one with a number can", async ({ request }) => {
    const [p] = await buyableProducts(request, 1)
    const reg = await region(request)
    const variant = await variantOf(request, p.handle)
    const make = async (phone: string | undefined) => {
      const { cart } = await ok(await request.post(`${ENV.backend}/store/carts`, { headers: store, data: { region_id: reg.id, email: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@phone.invalid`, shipping_address: address(phone), billing_address: address(phone), items: [{ variant_id: variant, quantity: 1 }] } }))
      const { shipping_options } = await ok(await request.get(`${ENV.backend}/store/shipping-options`, { headers: store, params: { cart_id: cart.id } }))
      await ok(await request.post(`${ENV.backend}/store/carts/${cart.id}/shipping-methods`, { headers: store, data: { option_id: shipping_options[0].id } }))
      const { payment_collection } = await ok(await request.post(`${ENV.backend}/store/payment-collections`, { headers: store, data: { cart_id: cart.id } }))
      await ok(await request.post(`${ENV.backend}/store/payment-collections/${payment_collection.id}/payment-sessions`, { headers: store, data: { provider_id: "pp_system_default" } }))
      return cart.id as string
    }
    for (const bad of [undefined, "", "0123", "abc"]) {
      const res = await request.post(`${ENV.backend}/store/carts/${await make(bad)}/complete`, { headers: store })
      const body = await res.text()
      expect(res.ok() && !/"type":"cart"/.test(body) ? "completed" : "refused", `phone ${JSON.stringify(bad)}: ${body.slice(0, 200)}`).toBe("refused")
      expect(body).toMatch(/mobile number/i)
    }
    const done = await ok(await request.post(`${ENV.backend}/store/carts/${await make(uniquePhone())}/complete`, { headers: store }))
    expect(done.type).toBe("order")
  })

  test("a shopper cannot write the shop's own kc_ keys into a cart or a line", async ({ request }) => {
    const [p] = await buyableProducts(request, 1)
    const reg = await region(request)
    const variant = await variantOf(request, p.handle)
    const forged = { kc_channel: "counter", kc_confirmation: "confirmed", kc_counter_parts: { due: 5000 }, kc_note: "please call" }
    const { cart } = await ok(await request.post(`${ENV.backend}/store/carts`, { headers: store, data: { region_id: reg.id, metadata: forged } }))
    expect(cart.metadata?.kc_note).toBe("please call")
    for (const k of ["kc_channel", "kc_confirmation", "kc_counter_parts"]) expect(cart.metadata?.[k], `${k} on create`).toBeUndefined()

    const updated = await ok(await request.post(`${ENV.backend}/store/carts/${cart.id}`, { headers: store, data: { metadata: { ...forged, kc_source: "web" } } }))
    expect(updated.cart.metadata?.kc_source).toBe("web")
    for (const k of ["kc_channel", "kc_confirmation", "kc_counter_parts"]) expect(updated.cart.metadata?.[k], `${k} on update`).toBeUndefined()

    const withLine = await ok(await request.post(`${ENV.backend}/store/carts/${cart.id}/line-items`, { headers: store, data: { variant_id: variant, quantity: 1, metadata: { kc_cost: 1, kc_bundle_group: "x", gift: "yes" } } }))
    const line = withLine.cart.items[0]
    expect(line.metadata?.kc_cost).toBeUndefined()
    expect(line.metadata?.kc_bundle_group).toBeUndefined()
    expect(line.metadata?.gift).toBe("yes")
  })

  test("a phone typed at sign-up is kept as unverified and does not give access to that number's loyalty points", async ({ request }) => {
    const email = `signup-${Date.now()}@example.com`
    const phone = uniquePhone()
    const reg = await request.post(`${ENV.backend}/auth/customer/emailpass/register`, { headers: store, data: { email, password: "supersecret1" } })
    const { token } = await ok(reg)
    const created = await ok(await request.post(`${ENV.backend}/store/customers`, { headers: { ...store, authorization: `Bearer ${token}` }, data: { email, first_name: "Sign", last_name: "Up", phone } }))
    expect(created.customer.phone ?? null).toBeNull()
    expect(created.customer.metadata?.kc_phone_unverified).toBe(phone)
    const login = await ok(await request.post(`${ENV.backend}/auth/customer/emailpass`, { headers: store, data: { email, password: "supersecret1" } }))
    const points = await ok(await request.get(`${ENV.backend}/store/kc/loyalty`, { headers: { ...store, authorization: `Bearer ${login.token}` } }))
    expect(points.reason).toBe("no_phone")
    expect(points.balance).toBe(0)
  })
})
