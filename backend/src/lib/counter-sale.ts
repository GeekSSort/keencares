import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { completeCartWorkflow, createCartWorkflow, createPaymentCollectionForCartWorkflow, createPaymentSessionsWorkflow, createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"
import { dhakaMidnight } from "./dates"
import { normalizeBdPhone } from "./phone"
import { withKeyLock } from "./key-lock"
import { regionFor } from "./bundles"
import { getTax } from "./tax"
import { splitPayment } from "./finance"
import { loyaltyForPhone } from "./loyalty"
import { COD_PROVIDER, getOrder, markDelivered, setOrderMeta, shipWholeOrder } from "./orders"
import { readOrders } from "./order-feed"
import { COUNTER, COUNTER_PAYMENTS, CounterPayment, CounterSaleInput, SaleLimits, checkSale, dueLeftOn, findUsedTrx, isCounterOrder, partsOf, planDiscount, usedTrxMessage } from "./counter-rules"

const OPTION_NAME = "Shop counter"

/** The ৳0 "handed over in the shop" delivery option. Hidden from the website (enabled_in_store = false); made on first use. */
async function counterOption(container: MedusaContainer, regionId: string) {
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const [existing] = await fulfillment.listShippingOptions({ name: OPTION_NAME }, { take: 1 })
  if (existing) return existing
  // same service zone and shipping profile as the delivery options, so it covers every product
  const [like] = await fulfillment.listShippingOptions({}, { take: 1, select: ["id", "service_zone_id", "shipping_profile_id", "provider_id"] })
  if (!like) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No delivery options are set up yet. Run the store setup first.")
  const { result } = await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: OPTION_NAME,
        price_type: "flat",
        provider_id: like.provider_id,
        service_zone_id: like.service_zone_id,
        shipping_profile_id: like.shipping_profile_id,
        type: { label: OPTION_NAME, description: "Handed over in the shop", code: "shop-counter" },
        prices: [{ currency_code: "bdt", amount: 0 }, { region_id: regionId, amount: 0 }],
        rules: [
          { attribute: "enabled_in_store", value: "false", operator: "eq" },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      },
    ] as any,
  })
  return result[0]
}

const phoneForms = (p: string) => [p, "+88" + p, "88" + p]

/** The sales made to a mobile number, newest first, for a customer who has no receipt with them. */
export async function salesOfPhone(container: MedusaContainer, raw: string) {
  const phone = normalizeBdPhone(raw)
  if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That is not a mobile number (01XXXXXXXXX)")
  const found = await container.resolve(Modules.ORDER).listOrders({ shipping_address: { phone: phoneForms(phone) } } as any, { select: ["id"], take: 20, order: { created_at: "DESC" } })
  if (!found.length) return { phone, sales: [] }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "display_id", "created_at", "status", "total", "metadata", "items.title", "items.product_title", "items.quantity"], filters: { id: found.map((o) => o.id) } })
  const sales = (data as any[])
    .filter((o) => o.status !== "canceled")
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .map((o) => ({
      display_id: o.display_id as number,
      created_at: o.created_at as string,
      total: Number(o.total),
      counter: isCounterOrder(o),
      items: ((o.items || []) as any[]).map((i) => `${i.product_title || i.title}${Number(i.quantity) > 1 ? ` ×${Number(i.quantity)}` : ""}`).join(", "),
    }))
  return { phone, sales }
}

/**
 * Who a mobile number belongs to, for the till. The number is the customer's ID: no name is asked for.
 * Returns their name if they have an account, and how many orders (website or counter) carry this number.
 */
export async function counterCustomer(container: MedusaContainer, rawPhone: string) {
  const phone = normalizeBdPhone(rawPhone)
  if (!phone) return null
  const [account] = await container.resolve(Modules.CUSTOMER).listCustomers({ phone: phoneForms(phone), has_account: true } as any, { take: 1 })
  const orders = await container.resolve(Modules.ORDER).listOrders({ shipping_address: { phone: phoneForms(phone) } } as any, { select: ["id"], take: 200 })
  return {
    phone,
    customer_id: (account?.id as string) || null,
    name: [account?.first_name, account?.last_name].filter(Boolean).join(" ") || null,
    orders: orders.length,
    // what this number still owes the shop from sales on credit
    due: (await listDues(container)).customers.find((c) => c.phone === phone)?.owed || 0,
    // their loyalty points, null while the programme is off
    loyalty: await loyaltyForPhone(container, phone),
  }
}

/**
 * Rings up a counter sale: order placed, payment recorded, items handed over. Returns the order id.
 *
 * Safe to repeat and safe to race. `sale_key` (made by the till once per sale attempt) makes a second Confirm after a lost answer return the sale
 * that was made, flagged `already`, instead of making another order (stock taken twice, cash counted twice). And a bKash TrxID is claimed under a
 * lock, so two tills (or a retry) cannot both pass the "is this ID already used" check and book one payment twice.
 */
export async function sellAtCounter(container: MedusaContainer, input: CounterSaleInput, staffId?: string, limits: SaleLimits = {}) {
  const run = async () => {
    try {
      return await ringUp(container, input, staffId, limits)
    } catch (e: any) {
      // the last pieces sold (here or on the website) between scanning and paying
      if (/required inventory/i.test(String(e?.message))) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is not enough stock left for this sale. Check the quantities and try again.")
      throw e
    }
  }
  const usesBkash = input.payment === "bkash" || input.also?.method === "bkash"
  const trx = usesBkash ? (input.transaction_id || "").trim().toUpperCase() : ""
  const withTrx = () => (trx ? withKeyLock(`trx:${trx}`, run) : run())
  const key = (input.sale_key || "").trim()
  if (!key) return withTrx()
  return withKeyLock(`sale:${key}`, async () => (await saleByKey(container, key)) ?? withTrx())
}

/** The sale a till already made for this key (within the last 6 hours), shaped like a fresh sale and flagged `already`; null when there is none. */
export async function saleByKey(container: MedusaContainer, key: string, now = Date.now()) {
  const recent = await readOrders(container, { fields: ["id", "display_id", "total", "metadata"], filters: { created_at: { $gte: new Date(now - 6 * 3600_000) } } })
  const hit = (recent as any[]).find((o) => o.metadata?.kc_sale_key === key)
  if (!hit) return null
  return { order_id: hit.id as string, display_id: hit.display_id as number | undefined, total: Number(hit.total), parts: (hit.metadata?.kc_counter_parts || {}) as Record<string, number>, warning: undefined as string | undefined, already: true as const }
}

async function ringUp(container: MedusaContainer, input: CounterSaleInput, staffId?: string, limits: SaleLimits = {}) {
  const region = await regionFor(container)
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No region is set up")
  const { phone, methods, trx, needsTrx } = checkSale(input, limits)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  if (needsTrx) {
    // ponytail: scans 90 days of orders in memory (every one of them, however many); index the ID in its own column when that gets slow
    const recent = await readOrders(container, { fields: ["id", "display_id", "metadata"], filters: { created_at: { $gte: dhakaMidnight(90) } } })
    const used = findUsedTrx(recent, trx)
    if (used) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, usedTrxMessage(used))
  }

  const { data: channels } = await query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 1, order: { created_at: "ASC" } } })
  const option = await counterOption(container, region.id)

  // the mobile number identifies the customer: a sale to a number with an account goes into that account
  const known = phone ? await counterCustomer(container, phone) : null
  const [first, ...rest] = (input.name || known?.name || "").trim().split(/\s+/).filter(Boolean)
  const address = { first_name: first || "Walk-in", last_name: rest.join(" ") || (first ? "" : "customer"), phone: phone || "", address_1: "Shop counter", city: "Dhaka City", country_code: "bd" }
  const { result: cart } = await createCartWorkflow(container).run({
    input: {
      region_id: region.id,
      sales_channel_id: (channels[0] as any)?.id,
      currency_code: region.currency_code,
      customer_id: known?.customer_id || undefined,
      // same placeholder rule as the website: orders group by phone and the address is never mailed
      email: phone ? `${phone}@phone.invalid` : "counter@phone.invalid",
      shipping_address: address,
      billing_address: address,
      items: input.items,
      promo_codes: input.promo_code ? [input.promo_code.trim().toUpperCase()] : undefined,
      // copied onto the order: tells the order.placed subscriber and the order desk to leave this one alone
      metadata: { kc_channel: COUNTER, kc_confirmation: "confirmed", kc_confirmed_by: "staff", kc_payment: "prepaid", kc_counter_payment: input.payment, kc_counter_trx: methods.includes("bkash") ? trx : null, kc_counter_discount: input.discount || null, kc_staff: staffId || null, kc_phone: phone, ...(input.sale_key ? { kc_sale_key: input.sale_key.trim() } : {}), ...(limits.offline ? { kc_offline: limits.offline } : {}) },
    } as any,
  })

  // A discount given at the till: taken off the lines as adjustments, shared by value, before the payment is set up.
  // It then flows into the order like any discount: the receipt, later refunds and profit all see the reduced price.
  if (input.discount) {
    // a line is worth its price times quantity, less what a promo code already took off (totals are not stored on a cart)
    const { data: priced } = await query.graph({ entity: "cart", fields: ["id", "items.id", "items.unit_price", "items.quantity", "items.is_tax_inclusive", "items.adjustments.amount"], filters: { id: cart.id } })
    const lines = (((priced[0] as any)?.items || []) as any[]).map((i) => ({
      id: i.id as string,
      inclusive: !!i.is_tax_inclusive,
      total: Number(i.unit_price) * Number(i.quantity) - ((i.adjustments || []) as any[]).reduce((t, x) => t + Number(x.amount || 0), 0),
    }))
    await container.resolve(Modules.CART).addLineItemAdjustments(planDiscount(lines, input.discount, limits.discount_max_percent) as any)
  }

  // added through the cart module: the option is hidden from the store API on purpose, so the store workflow would refuse it
  await container.resolve(Modules.CART).addShippingMethods([{ cart_id: cart.id, name: OPTION_NAME, amount: 0, shipping_option_id: option.id }] as any)
  await createPaymentCollectionForCartWorkflow(container).run({ input: { cart_id: cart.id } })
  const { data: carts } = await query.graph({ entity: "cart", fields: ["id", "payment_collection.id"], filters: { id: cart.id } })
  await createPaymentSessionsWorkflow(container).run({ input: { payment_collection_id: (carts[0] as any).payment_collection.id, provider_id: COD_PROVIDER } })
  const { result } = await completeCartWorkflow(container).run({ input: { id: cart.id } })

  // The sale is recorded at this point. Handing over and recording the money follow; if either fails the order
  // still exists, so the caller gets the id plus a warning rather than an error that would invite a second sale.
  let warning: string | undefined
  let parts: Record<string, number> = {}
  try {
    const order = await getOrder(container, result.id)
    // which method took how much; the cash part is what goes into the drawer, the "due" part is owed by the customer
    parts = splitPayment(Number(order!.total), input.payment, input.also)
    await setOrderMeta(container, order!, { kc_counter_parts: parts })
    await shipWholeOrder(container, order!, { tracking_number: `COUNTER-${order!.display_id}` })
    await markDelivered(container, (await getOrder(container, result.id))!)
  } catch (e: any) {
    warning = `Sale saved, but it could not be marked as handed over: ${e.message}. Open the order to finish it.`
    container.resolve(ContainerRegistrationKeys.LOGGER).error(`[counter] ${result.id}: ${e.message}`)
  }
  const placed = await getOrder(container, result.id)
  return { order_id: result.id as string, display_id: placed?.display_id as number | undefined, total: Number(placed?.total ?? 0), parts, warning }
}

/**
 * Corrects how a counter sale was paid, when the cashier pressed the wrong one (cash instead of bKash, say).
 * It changes which total the money is counted under, so the drawer and the day's figures follow.
 */
export async function editCounterPayment(container: MedusaContainer, orderId: string, input: { payment: CounterPayment; transaction_id?: string | null }) {
  const order = await getOrder(container, orderId)
  if (!order || !isCounterOrder(order)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That is not a counter sale")
  const was = Object.keys(partsOf(order, 0))
  if (was.length > 1 || was[0] === "due") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A sale paid in two parts or on credit cannot be changed here. Take it back as a return and ring it up again.")
  const trx = (input.transaction_id || "").trim().toUpperCase()
  if (input.payment === "bkash") {
    if (!/^[A-Z0-9]{8,12}$/.test(trx)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the bKash transaction ID (letters and numbers, like AGK7X2L9QP)")
    const recent = await readOrders(container, { fields: ["id", "display_id", "metadata"], filters: { created_at: { $gte: dhakaMidnight(90) } } })
    const used = findUsedTrx(recent, trx, orderId)
    if (used) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, usedTrxMessage(used))
  }
  await setOrderMeta(container, order, { kc_counter_payment: input.payment, kc_counter_trx: input.payment === "bkash" ? trx : null, ...(order.metadata?.kc_counter_parts ? { kc_counter_parts: { [input.payment]: Number(Object.values(order.metadata.kc_counter_parts)[0]) } } : {}) })
  return { order_id: orderId, payment: input.payment }
}

/**
 * Money that moved at the counter after the sale itself, in a period, per method: refunds given back
 * (order.metadata.kc_returns) and credit collected from customers (order.metadata.kc_due_paid).
 * A refund "by due" is not money: it only lowers what the customer owes.
 */
export async function movesSince(container: MedusaContainer, since: Date, until?: Date) {
  // both rewrite the order's metadata, so every order touched since then was updated since then
  const data = await readOrders(container, { fields: ["id", "metadata"], filters: { updated_at: { $gte: since } } })
  const blank = () => Object.fromEntries(COUNTER_PAYMENTS.map((p) => [p, 0])) as Record<string, number>
  const refunds = blank(), collected = blank()
  const inside = (at: string) => new Date(at).getTime() >= since.getTime() && (!until || new Date(at).getTime() < until.getTime())
  for (const o of data as any[]) {
    for (const r of (o.metadata?.kc_returns || []) as any[]) if (inside(r.at)) refunds[r.by] = (refunds[r.by] || 0) + Number(r.amount || 0)
    for (const c of (o.metadata?.kc_due_paid || []) as any[]) if (inside(c.at)) collected[c.by] = (collected[c.by] || 0) + Number(c.amount || 0)
  }
  return { refunds, collected }
}

/** Money given back at the counter since a moment, per refund method. */
export const refundsSince = async (container: MedusaContainer, since: Date) => (await movesSince(container, since)).refunds

/* ---------- sales on credit (baki) ---------- */

/** Everyone who owes the shop, biggest first, with the credit sales behind each amount (oldest first). */
export async function listDues(container: MedusaContainer) {
  // ponytail: reads every order to find the credit sales; give credit its own table when this gets slow (it used to stop at 20,000 and drop the newest)
  const data = await readOrders(container, {
    fields: ["id", "display_id", "created_at", "status", "metadata", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone"],
    filters: { status: { $ne: "canceled" } }, order: "ASC",
  })
  const by = new Map<string, { phone: string; name: string; owed: number; sales: { order_id: string; display_id: number; created_at: string; due: number; left: number; paid: any[] }[] }>()
  for (const o of data as any[]) {
    const left = dueLeftOn(o)
    if (left <= 0) continue
    const phone = (o.metadata?.kc_phone || normalizeBdPhone(o.shipping_address?.phone) || "") as string
    const c = by.get(phone) || { phone, name: "", owed: 0, sales: [] }
    c.name = c.name || [o.shipping_address?.first_name, o.shipping_address?.last_name].filter((n: string) => n && !["Walk-in", "customer"].includes(n)).join(" ")
    c.owed = Math.round((c.owed + left) * 100) / 100
    c.sales.push({ order_id: o.id, display_id: o.display_id, created_at: o.created_at, due: Number(o.metadata.kc_counter_parts.due), left, paid: (o.metadata.kc_due_paid || []) as any[] })
    by.set(phone, c)
  }
  const customers = [...by.values()].sort((a, b) => b.owed - a.owed)
  return { customers, total: Math.round(customers.reduce((s, c) => s + c.owed, 0) * 100) / 100 }
}

/**
 * Records money a customer paid towards what they owe. It goes against their credit sales, oldest first, so the
 * cashier only needs the number and the amount. Cash collected goes into the drawer like a cash sale.
 */
export function collectDue(container: MedusaContainer, input: { phone: string; amount: number; by: CounterPayment }, staffId?: string) {
  // one collection at a time: two collected together each read the same list of what was already paid and each wrote `[...thatList, new]`, so one
  // of them was lost from the books (money taken, nothing recorded). The dues are read again inside the lock.
  return withKeyLock("dues", () => collectDueNow(container, input, staffId))
}

async function collectDueNow(container: MedusaContainer, input: { phone: string; amount: number; by: CounterPayment }, staffId?: string) {
  const phone = normalizeBdPhone(input.phone)
  const customer = phone ? (await listDues(container)).customers.find((c) => c.phone === phone) : null
  if (!customer) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This number does not owe anything")
  const amount = Math.round(input.amount * 100) / 100
  if (amount > customer.owed) throw new MedusaError(MedusaError.Types.INVALID_DATA, `This customer only owes ৳${customer.owed}`)
  let left = amount
  for (const s of customer.sales) {
    if (left <= 0) break
    const part = Math.round(Math.min(left, s.left) * 100) / 100
    await setOrderMeta(container, { id: s.order_id }, { kc_due_paid: [...s.paid, { at: new Date().toISOString(), amount: part, by: input.by, staff: staffId || null }] })
    left = Math.round((left - part) * 100) / 100
  }
  return { phone: customer.phone, name: customer.name, collected: amount, by: input.by, still_owed: Math.round((customer.owed - amount) * 100) / 100 }
}

/**
 * Counter sales since midnight in Dhaka, for the till's top bar. Per payment method: what was taken (the payment
 * amounts, which do not change when items come back later) and what was refunded today. Net = taken - refunded.
 */
export async function counterSummary(container: MedusaContainer) {
  const since = dhakaMidnight()
  // ponytail: reads the day's orders and filters in memory; filter in SQL when a day is thousands of orders
  const data = await readOrders(container, {
    fields: ["id", "display_id", "created_at", "total", "status", "metadata", "shipping_address.first_name", "shipping_address.phone",
      "payment_collections.payments.amount", "payment_collections.payments.captured_at"],
    filters: { created_at: { $gte: since }, status: { $ne: "canceled" } },
  })
  const sales = (data as any[]).filter(isCounterOrder)
  const paidOn = (o: any) => ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at).reduce((s, p) => s + Number(p.amount), 0)
  const taken: Record<string, number> = Object.fromEntries(COUNTER_PAYMENTS.map((p) => [p, 0]))
  let credit = 0 // sold on credit today: no money came in for it
  for (const o of sales) for (const [method, amount] of Object.entries(partsOf(o, paidOn(o)))) {
    if (method === "due") credit += Number(amount); else taken[method] = (taken[method] || 0) + Number(amount)
  }
  const { refunds, collected } = await movesSince(container, since)
  // money customers paid today towards older credit counts as taken today, under the method they paid with
  for (const p of COUNTER_PAYMENTS) taken[p] += collected[p] || 0
  // only real money: a refund "by due" just lowers what a customer owes
  const sum = (r: Record<string, number>) => COUNTER_PAYMENTS.reduce((a, p) => a + (r[p] || 0), 0)
  const tax = await getTax(container)
  return {
    since,
    // so the till can show the same total the server will charge
    tax: { on: tax.on, name: tax.name, included: tax.included },
    count: sales.length,
    taken,
    refunds,
    credit: Math.round(credit * 100) / 100,
    collected: Math.round(sum(collected) * 100) / 100,
    // what each method holds after today's refunds; for cash this is today's change in the drawer
    by_payment: Object.fromEntries(COUNTER_PAYMENTS.map((p) => [p, (taken[p] || 0) - (refunds[p] || 0)])),
    total: sum(taken) - sum(refunds),
    recent: sales.slice(0, 10).map((o) => ({ id: o.id, display_id: o.display_id, created_at: o.created_at, total: Number(o.total), payment: o.metadata.kc_counter_payment, parts: partsOf(o, paidOn(o)), transaction_id: o.metadata.kc_counter_trx || null, phone: o.shipping_address?.phone || null })),
  }
}

/* ---------- returns at the counter ---------- */
