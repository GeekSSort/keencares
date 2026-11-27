import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect } from "../../fixtures"

/**
 * The till repeats and races: a Confirm pressed again after a lost answer, two tills sending one bKash TrxID, the closing pressed twice, and a
 * cashier asking for what is not theirs. Each must leave the books right. Makes its own product and deletes it at the end.
 */
test.describe.configure({ mode: "serial" })

const PRICE = 150
const title = `E2E till safety ${Date.now().toString(36)}`
let variant = ""
let product = ""

const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }
const get = async (request: APIRequestContext, url: string) => ok(await request.get(url))
const shelf = async (request: APIRequestContext) => (await get(request, `/admin/kc/stock?q=${encodeURIComponent(title)}`)).items.find((i: any) => i.variant_id === variant)
const key = () => `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
const trx = () => "T" + Math.random().toString(36).slice(2, 11).toUpperCase().padEnd(9, "X")

test.describe("Till safety", () => {
  test("setup: a counted product", async ({ request }) => {
    const tax = (await get(request, "/admin/kc/counter/sales")).tax
    test.skip(tax?.on && !tax.included, "Tax is added on top in this database; the exact totals below assume shelf prices are what the customer pays")
    const made = await ok(await request.post("/admin/kc/products", { data: { title, price: PRICE, cost: 90, quantity: 20 } }))
    variant = made.variant_id; product = made.product_id
    expect((await shelf(request)).stocked).toBe(20)
  })

  test("the same sale key sent again (a lost answer) returns the sale it made: one order, stock taken once", async ({ request }) => {
    const sale_key = key()
    const body = { items: [{ variant_id: variant, quantity: 2 }], payment: "cash", sale_key }
    const first = await ok(await request.post("/admin/kc/counter/sales", { data: body }))
    expect((await shelf(request)).stocked).toBe(18)
    const again = await ok(await request.post("/admin/kc/counter/sales", { data: body }))
    expect(again.order_id).toBe(first.order_id)
    expect(again.already).toBe(true)
    expect((await shelf(request)).stocked, "the repeat did not take stock again").toBe(18)
  })

  test("two requests with one sale key arriving together make one order", async ({ request }) => {
    const sale_key = key()
    const body = { items: [{ variant_id: variant, quantity: 1 }], payment: "cash", sale_key }
    const [a, b] = await Promise.all([request.post("/admin/kc/counter/sales", { data: body }), request.post("/admin/kc/counter/sales", { data: body })])
    const ja = await ok(a), jb = await ok(b)
    expect(ja.order_id).toBe(jb.order_id)
    expect((await shelf(request)).stocked, "one piece, not two").toBe(17)
  })

  test("a different sale key is a different sale", async ({ request }) => {
    await ok(await request.post("/admin/kc/counter/sales", { data: { items: [{ variant_id: variant, quantity: 1 }], payment: "cash", sale_key: key() } }))
    await ok(await request.post("/admin/kc/counter/sales", { data: { items: [{ variant_id: variant, quantity: 1 }], payment: "cash", sale_key: key() } }))
    expect((await shelf(request)).stocked).toBe(15)
  })

  test("one bKash TrxID sent by two tills at once is accepted once", async ({ request }) => {
    const id = trx()
    const mk = () => request.post("/admin/kc/counter/sales", { data: { items: [{ variant_id: variant, quantity: 1 }], payment: "bkash", transaction_id: id, sale_key: key() } })
    const [a, b] = await Promise.all([mk(), mk()])
    const statuses = [a.status(), b.status()].sort()
    expect(statuses[0], `${statuses}`).toBeLessThan(300)
    expect(statuses[1], "the second use of the same TrxID is refused").toBeGreaterThanOrEqual(400)
    expect((await shelf(request)).stocked).toBe(14)
  })

  test("the closing pressed twice makes one closing", async ({ request }) => {
    const state = await get(request, "/admin/kc/counter/closing")
    const body = { counted: Math.round(state.expected), carried: 0 }
    const first = await ok(await request.post("/admin/kc/counter/closing", { data: body }))
    const second = await ok(await request.post("/admin/kc/counter/closing", { data: body }))
    expect(second.closing?.id ?? second.id).toBe(first.closing?.id ?? first.id)
  })

  test("clean up: delete the product", async ({ request }) => {
    if (product) expect((await request.delete(`/admin/products/${product}`)).ok()).toBeTruthy()
  })
})
