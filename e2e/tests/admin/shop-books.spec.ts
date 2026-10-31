import { APIRequestContext, APIResponse } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { uniquePhone } from "../../config/test-data"

/**
 * The shop's books, end to end through the admin API: a counter sale, a sale paid in two parts, a sale on
 * credit and its collection, returns, a write-off, a purchase, the history and the month report, each checked
 * to the taka. These run on Medusa's own workflows (cart, order, return, refund, inventory, pricing), so this
 * is the test that says whether a Medusa upgrade broke the money. No SMS is sent: counter sales text nobody.
 *
 * It makes its own product and deletes it at the end; the test sales stay in the local database.
 */
test.describe.configure({ mode: "serial" })

const PRICE = 200
const COST = 120.5
const title = `E2E books ${Date.now().toString(36)}`
let variant = ""
let product = ""
let cashSale = { id: "", display_id: 0 }

const ok = async (r: APIResponse) => { expect(r.ok(), `${r.url()} -> ${r.status()} ${await r.text()}`).toBeTruthy(); return r.json() }
const get = async (request: APIRequestContext, url: string) => ok(await request.get(url))
const post = async (request: APIRequestContext, url: string, data: unknown) => ok(await request.post(url, { data }))
const shelf = async (request: APIRequestContext) => (await get(request, `/admin/kc/stock?q=${encodeURIComponent(title)}`)).items.find((i: any) => i.variant_id === variant)
const drawer = (request: APIRequestContext) => get(request, "/admin/kc/counter/closing")
const today = (request: APIRequestContext) => get(request, "/admin/kc/counter/sales")
const trx = () => "E" + Math.random().toString(36).slice(2, 11).toUpperCase().padEnd(9, "X")
const near = (a: number, b: number) => expect(Math.round((a - b) * 100)).toBe(0)

test.describe("Shop books @upgrade", () => {
  test("setup: a counted product with a cost price", async ({ request }) => {
    const tax = (await today(request)).tax
    test.skip(tax?.on && !tax.included, "Tax is added on top in this database; the exact totals below assume shelf prices are what the customer pays")
    const made = await post(request, "/admin/kc/products", { title, price: PRICE, cost: COST, quantity: 10 })
    variant = made.variant_id; product = made.product_id
    const row = await shelf(request)
    expect(row.stocked).toBe(10)
    expect(row.cost).toBe(COST)
    expect(row.price).toBe(PRICE)
  })

  test("a cash sale takes stock down and puts the money in the drawer", async ({ request }) => {
    const before = await drawer(request)
    const sale = await post(request, "/admin/kc/counter/sales", { items: [{ variant_id: variant, quantity: 2 }], payment: "cash" })
    cashSale = { id: sale.order_id, display_id: sale.display_id }
    expect(sale.total).toBe(2 * PRICE)
    expect(sale.parts).toEqual({ cash: 2 * PRICE })
    expect(sale.warning).toBeUndefined()
    expect((await shelf(request)).stocked).toBe(8)
    near((await drawer(request)).cash_sales - before.cash_sales, 2 * PRICE)
  })

  test("a sale paid in two parts splits to the taka, and a discount comes off the total", async ({ request }) => {
    const before = await today(request)
    const cashBefore = (await drawer(request)).cash_sales
    const sale = await post(request, "/admin/kc/counter/sales", { items: [{ variant_id: variant, quantity: 1 }], payment: "cash", also: { method: "bkash", amount: 50 }, transaction_id: trx(), discount: 20 })
    expect(sale.total).toBe(PRICE - 20)
    expect(sale.parts).toEqual({ cash: PRICE - 20 - 50, bkash: 50 })
    const after = await today(request)
    near(after.by_payment.bkash - before.by_payment.bkash, 50)
    near((await drawer(request)).cash_sales - cashBefore, PRICE - 20 - 50)
  })

  test("credit: sold, partly collected, partly returned, then cleared", async ({ request }) => {
    const phone = uniquePhone()
    const owed = async () => (await get(request, "/admin/kc/counter/dues")).customers.find((c: any) => c.phone === phone)?.owed ?? 0
    const refused = await request.post("/admin/kc/counter/sales", { data: { items: [{ variant_id: variant, quantity: 1 }], payment: "due" } })
    expect(refused.status(), "credit without a customer number must be refused").toBe(400)

    const sale = await post(request, "/admin/kc/counter/sales", { items: [{ variant_id: variant, quantity: 2 }], payment: "due", phone })
    expect(sale.parts).toEqual({ due: 2 * PRICE })
    expect(await owed()).toBe(2 * PRICE)

    const collectedBefore = (await drawer(request)).cash_collected
    const paid = await post(request, "/admin/kc/counter/dues", { phone, amount: 150, by: "cash" })
    expect(paid.still_owed).toBe(2 * PRICE - 150)
    near((await drawer(request)).cash_collected - collectedBefore, 150)

    // one piece comes back and is taken off what they owe, not handed back as cash
    const order = await get(request, `/admin/kc/counter/returns?code=KC${sale.display_id}`)
    const back = await post(request, "/admin/kc/counter/returns", { order_id: order.id, items: [{ id: order.items[0].id, quantity: 1 }], refund_by: "due" })
    expect(back.refunded).toBe(PRICE)
    expect(back.warning).toBeUndefined()
    expect(await owed()).toBe(2 * PRICE - 150 - PRICE)

    await post(request, "/admin/kc/counter/dues", { phone, amount: 50, by: "bkash" })
    expect(await owed()).toBe(0)
  })

  test("a return gives the money back and puts the piece back on the shelf", async ({ request }) => {
    const stockBefore = (await shelf(request)).stocked
    const refundsBefore = (await drawer(request)).cash_refunds
    const order = await get(request, `/admin/kc/counter/returns?code=KC${cashSale.display_id}`)
    expect(order.items[0].returnable).toBe(2)
    const back = await post(request, "/admin/kc/counter/returns", { order_id: order.id, items: [{ id: order.items[0].id, quantity: 1 }], refund_by: "cash" })
    expect(back.refunded).toBe(PRICE)
    expect(back.warning).toBeUndefined()
    expect((await shelf(request)).stocked).toBe(stockBefore + 1)
    near((await drawer(request)).cash_refunds - refundsBefore, PRICE)
    expect((await get(request, `/admin/kc/counter/returns?code=KC${cashSale.display_id}`)).items[0].returnable).toBe(1)
  })

  test("a write-off costs what the pieces cost, and undo puts them back", async ({ request }) => {
    const stockBefore = (await shelf(request)).stocked
    const off = await post(request, "/admin/kc/writeoffs", { variant_id: variant, quantity: 2, reason: "damaged" })
    expect(off.writeoff.loss).toBe(2 * COST)
    expect((await shelf(request)).stocked).toBe(stockBefore - 2)
    await ok(await request.delete(`/admin/kc/writeoffs/${off.writeoff.id}`))
    expect((await shelf(request)).stocked).toBe(stockBefore)
  })

  test("a purchase adds stock and averages the cost; deleting it takes the stock back", async ({ request }) => {
    const before = await shelf(request)
    const day = new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10)
    const bought = await post(request, "/admin/kc/purchases", { supplier: "E2E Supplier", bought_on: day, items: [{ variant_id: variant, quantity: 5, cost: 150, expiry: "2031-12" }], paid: 0 })
    expect(bought.purchase.total).toBe(750)
    const after = await shelf(request)
    expect(after.stocked).toBe(before.stocked + 5)
    near(after.cost, Math.round(((before.stocked * COST + 5 * 150) / (before.stocked + 5)) * 100) / 100)
    expect(after.batches).toContainEqual({ expiry: "2031-12", quantity: 5 })
    await ok(await request.delete(`/admin/kc/purchases/${bought.purchase.id}`))
    expect((await shelf(request)).stocked).toBe(before.stocked)
    // put the cost price back for whoever reads the numbers later
    await post(request, "/admin/kc/counter/cost", { variant_id: variant, cost: COST })
  })

  test("a sale made offline is booked at what was charged, and never twice", async ({ request }) => {
    const cashBefore = (await drawer(request)).cash_sales
    const stockBefore = (await shelf(request)).stocked
    // sold on the counter PC while the internet was down: 2 pieces at 10 under today's price, less a 15 taka discount
    const sale = { offline_id: crypto.randomUUID(), receipt_no: `OFF-990101-${Date.now() % 100000}`, sold_at: new Date().toISOString(), items: [{ variant_id: variant, quantity: 2, unit_price: PRICE - 10 }], discount: 15, payment: "cash", payable: 2 * (PRICE - 10) - 15 }
    const [first] = (await post(request, "/admin/kc/counter/offline", { sales: [sale] })).results
    expect(first.error).toBeUndefined()
    expect(first.status).toBe("synced")
    expect(first.total).toBe(sale.payable)
    // the desktop app sends it again after a dropped connection: the same order comes back, nothing new is made
    const [again] = (await post(request, "/admin/kc/counter/offline", { sales: [sale] })).results
    expect(again.status).toBe("already")
    expect(again.order_id).toBe(first.order_id)
    expect((await shelf(request)).stocked).toBe(stockBefore - 2)
    near((await drawer(request)).cash_sales - cashBefore, sale.payable)
    // a return finds it by the number printed on the offline receipt
    expect((await get(request, `/admin/kc/counter/returns?code=${sale.receipt_no}`)).id).toBe(first.order_id)
  })

  test("a customer about to run out is reminded once, and counted when they buy again", async ({ request }) => {
    const phone = uniquePhone()
    const list = (tab: string) => get(request, `/admin/kc/crm?tab=${tab}&q=${phone}`)
    const start = await list("now")
    test.skip(start.settings.days_before < 1, "Reminders are set to the very day a pack runs out; this test needs at least one day before")
    // one pack lasts a day, so a customer who buys it now is due a reminder at once
    await post(request, "/admin/kc/crm/lasts", { product_id: product, days: 1 })
    const first = await post(request, "/admin/kc/counter/sales", { items: [{ variant_id: variant, quantity: 1 }], payment: "cash", phone })
    const [due] = (await list("now")).rows
    expect(due).toMatchObject({ phone, product_id: product, order_id: first.order_id, days_left: 1, times: 1, contacted: null })
    // a counter customer ticked nothing, so no SMS unless the owner switched that on: staff call instead
    if (!start.settings.counter_sms) expect((await request.post("/admin/kc/crm", { data: { phone, how: "sms", product_id: product, order_id: first.order_id } })).ok()).toBeFalsy()
    await post(request, "/admin/kc/crm", { phone, how: "call", product_id: product, order_id: first.order_id })
    expect((await list("now")).rows).toEqual([])
    expect((await list("reminded")).rows[0].contacted.how).toBe("call")
    // they come in and buy it again: the reminder worked, and the countdown starts over on the new sale
    const second = await post(request, "/admin/kc/counter/sales", { items: [{ variant_id: variant, quantity: 1 }], payment: "cash", phone })
    const after = await list("now")
    expect(after.rows[0]).toMatchObject({ order_id: second.order_id, times: 2, contacted: null })
    expect(after.came_back.returned).toBe(start.came_back.returned + 1)
    // "do not remind me" takes the number off every list; the card keeps the whole story
    await post(request, "/admin/kc/crm", { phone, how: "stop" })
    expect((await list("now")).rows).toEqual([])
    const card = (await get(request, `/admin/kc/crm/customer?phone=${phone}`)).customer
    expect(card).toMatchObject({ phone, orders: 2, counter: 2, stopped: true })
    near(card.spent, first.total + second.total)
    expect(card.log.map((l: any) => l.how)).toEqual(["stop", "call"])
  })

  test("the history has a line for each of these, and the month report downloads", async ({ request }) => {
    const kinds = (await get(request, "/admin/kc/activity?limit=200")).items.map((i: any) => i.kind)
    for (const kind of ["product.add", "sale.discount", "sale.offline", "sale.credit", "due.collect", "sale.return", "stock.writeoff", "stock.writeoff.undo", "purchase.add", "purchase.delete", "cost.change", "product.lasts", "crm.call", "crm.stop"]) expect(kinds, `history line "${kind}"`).toContain(kind)
    // the report is an Excel workbook by default; the CSV is the same figures as plain text
    const report = await request.get("/admin/kc/report?format=csv")
    expect(report.status()).toBe(200)
    expect(report.headers()["content-type"]).toContain("text/csv")
    const csv = await report.text()
    for (const row of ["Profit on the products", "Profit after all costs", "Cash taken", "Customers still owe you"]) expect(csv).toContain(row)
  })

  test("an order the courier never reports can be marked delivered by hand", async ({ placedOrder, request }) => {
    // booked with the courier, but its status never arrives
    await post(request, `/admin/kc/orders/${placedOrder.id}/courier`, { courier: "steadfast" })
    expect((await get(request, `/admin/kc/orders/${placedOrder.id}/risk`)).stage).toBe("shipped")

    // staff say which courier it really was and the tracking number from the courier's own panel
    await post(request, `/admin/kc/orders/${placedOrder.id}/delivered`, { courier: "steadfast", tracking: "E2EHAND001" })

    // the same bookkeeping as a courier-reported delivery: delivered, completed, cash captured
    const risk = await get(request, `/admin/kc/orders/${placedOrder.id}/risk`)
    expect(risk.stage).toBe("delivered")
    expect(risk.courier.status).toBe("delivered")
    expect(risk.courier.tracking_code).toBe("E2EHAND001")
    const order = (await get(request, `/admin/orders/${placedOrder.id}`)).order
    // the shop keeps order.status "pending" for delivered orders: the lifecycle lives in metadata
    expect(order.status).not.toBe("canceled")
    expect(order.fulfillments[0].delivered_at).toBeTruthy()
    const kinds = (await get(request, "/admin/kc/activity?limit=50")).items.map((i: any) => i.kind)
    expect(kinds).toContain("sale.delivered")
  })

  test("clean up: the test product is removed", async ({ request }) => {
    test.skip(!product, "no product was made")
    await ok(await request.delete(`/admin/products/${product}`))
  })
})
