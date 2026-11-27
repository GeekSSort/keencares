import { MedusaContainer } from "@medusajs/framework/types"
import { graphAll, readRows } from "./read-all"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./dates"
import { cashState } from "./cashup"
import { batchesSince, purchaseBatches } from "./batches"
import { costOf, isCounterOrder } from "./counter-rules"
import { listDues, refundsSince } from "./counter-sale"
import { costLookup, profitLine } from "./profit"
import { listWriteOffs } from "./writeoffs"
import { batchesLeft, daysToExpiry, EXPIRY_SOON_DAYS, validExpiry } from "./expiry"
import { countsAsSale, grossProfit, netProfit, netSales, orderRates, ProfitLine } from "./finance"
import { kc } from "./kc-service"
import { taxReport } from "./tax-report"
import { readOldOpenOrders, readOrders } from "./order-feed"
import { stageOf } from "./order-lifecycle"

const DAYS = 30
const CHART_DAYS = 14
const LOW = 5 // same "running low" line as the Counter sale tiles

/**
 * Everything the admin dashboard shows, in one read: sales by day (website and counter), what is waiting for
 * staff, the best sellers and what is running out. "Sales" is the value of orders placed, not money collected:
 * a cash-on-delivery order counts on the day it is ordered. Cancelled orders are left out.
 */
export async function dashboard(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  // ponytail: reads a month of orders and adds them up in memory (all of them, however many); aggregate in SQL when that gets slow
  const data = await readOrders(container, {
    fields: ["id", "created_at", "total", "status", "metadata", "items.product_title", "items.title", "items.quantity", "items.unit_price", "items.thumbnail",
      "items.id", "items.variant_id", "items.product_id", "items.total", "items.tax_total", "items.detail.return_requested_quantity", "items.detail.return_received_quantity",
      "payment_collections.payments.captured_at"],
    filters: { created_at: { $gte: dhakaMidnight(DAYS - 1) } },
  })
  // cancelled orders, refused calls and parcels the courier brought back are not sales
  const orders = (data as any[]).filter(countsAsSale)
  const lost = (data as any[]).length - orders.length

  const sum = (list: any[]) => ({ total: list.reduce((s, o) => s + Number(o.total), 0), orders: list.length })
  const onDay = (daysAgo: number) => { const day = dhakaDay(dhakaMidnight(daysAgo)); return orders.filter((o) => dhakaDay(o.created_at) === day) }
  const since = (daysAgo: number) => { const from = dhakaMidnight(daysAgo).getTime(); return orders.filter((o) => new Date(o.created_at).getTime() >= from) }

  const days = Array.from({ length: CHART_DAYS }, (_, i) => {
    const list = onDay(CHART_DAYS - 1 - i)
    const counter = list.filter(isCounterOrder)
    return { date: dhakaDay(dhakaMidnight(CHART_DAYS - 1 - i)), online: sum(list).total - sum(counter).total, counter: sum(counter).total, orders: list.length }
  })

  // what the Order desk is waiting on (website orders only; counter sales are finished at the till)
  const waiting = { to_confirm: 0, to_ship: 0, in_transit: 0 }
  // the open orders older than the month too: they do not count as this month's sales but they are still waiting for someone
  const olderOpen = (await readOldOpenOrders(container, dhakaMidnight(DAYS - 1), ["id", "status", "metadata"])).filter(countsAsSale)
  for (const o of [...orders, ...olderOpen]) {
    if (isCounterOrder(o)) continue
    // one rule for "where is this order" (lib/order-lifecycle.ts): an order cancelled on Medusa's own screen is no longer counted as waiting
    const stage = stageOf(o)
    if (stage === "pending") waiting.to_confirm++
    else if (stage === "confirmed") waiting.to_ship++
    else if (stage === "booked" || stage === "in_transit") waiting.in_transit++
  }

  const sold = new Map<string, { title: string; thumbnail: string | null; units: number; value: number }>()
  for (const o of orders) for (const i of o.items || []) {
    const title = i.product_title || i.title
    const row = sold.get(title) || { title, thumbnail: i.thumbnail || null, units: 0, value: 0 }
    row.units += Number(i.quantity)
    row.value += Number(i.unit_price) * Number(i.quantity)
    sold.set(title, row)
  }

  /*
   * Profit = what the products sold for, minus what they cost to buy (gross profit; rent, salaries, courier and
   * gateway fees are not known here). The cost is the one saved on the order line when it was sold; older orders
   * fall back to today's cost price. Returned pieces are left out of both sides. Products with no cost price
   * cannot be judged, so they are counted separately instead of being treated as free.
   */
  const { costNow, unitCost: costFor } = await costLookup(container, dhakaMidnight(DAYS - 1))
  const earned = new Map<string, { title: string; thumbnail: string | null; units: number; sales: number; cost: number }>()
  const profit = (list: any[], perProduct = false) => {
    const lines: ProfitLine[] = []
    for (const o of list) for (const i of o.items || []) {
      const line = profitLine(i, costFor)
      if (!line) continue
      const { sales, pieces, unitCost } = line
      lines.push(line)
      if (perProduct && unitCost !== null) {
        const title = i.product_title || i.title
        const row = earned.get(title) || { title, thumbnail: i.thumbnail || null, units: 0, sales: 0, cost: 0 }
        row.units += pieces; row.sales += sales; row.cost += unitCost * pieces
        earned.set(title, row)
      }
    }
    return grossProfit(lines)
  }

  const { data: variants } = await graphAll(query, {
    entity: "variant",
    fields: ["id", "allow_backorder", "product.id", "product.title", "product.thumbnail", "product.status", "inventory_items.required_quantity", "inventory_items.inventory.location_levels.available_quantity",
      "inventory_items.inventory.location_levels.stocked_quantity"],
    filters: { manage_inventory: true } as any,
  })
  const counted = (variants as any[]).filter((v) => v.product?.status === "published" && !v.allow_backorder).map((v) => ({
    product_id: v.product.id as string, title: v.product.title as string, thumbnail: (v.product.thumbnail || null) as string | null,
    available: Math.min(...((v.inventory_items || []) as any[]).map((ii) => Math.floor(((ii.inventory?.location_levels || []) as any[]).reduce((s, l) => s + Number(l.available_quantity || 0), 0) / Math.max(1, Number(ii.required_quantity) || 1))), Infinity),
  })).map((v) => ({ ...v, available: v.available === Infinity ? 0 : v.available }))

  const service = kc(container)
  const [[, open], [, overdue], [, reviews]] = await Promise.all([
    service.listAndCountSupportTickets({ status: "open" }, { take: 1 }),
    service.listAndCountSupportTickets({ status: "open", due_at: { $lt: new Date() } } as any, { take: 1 }),
    service.listAndCountReviews({ status: "pending" }, { take: 1 }),
  ])

  /* ---------- what needs the owner's eye: expiry, empty shelves, stock that does not sell ---------- */
  const { data: products } = await graphAll(query, {
    entity: "product",
    fields: ["id", "title", "thumbnail", "status", "metadata", "variants.id", "variants.manage_inventory", "variants.metadata",
      "variants.inventory_items.inventory.location_levels.stocked_quantity"],
  })
  const batches = await purchaseBatches(container)
  const soldUnits = new Map<string, number>()
  for (const o of orders) for (const i of o.items || []) if (i.product_id) soldUnits.set(i.product_id, (soldUnits.get(i.product_id) || 0) + Number(i.quantity))
  const todayDay = dhakaDay(new Date())
  const shelf = (products as any[]).filter((p) => p.status === "published").map((p) => {
    const tracked = ((p.variants || []) as any[]).filter((v) => v.manage_inventory)
    const stocked = tracked.reduce((n, v) => n + ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || []).reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0), 0)
    const cost = costOf((p.variants || [])[0])
    return {
      product_id: p.id as string, title: p.title as string, thumbnail: (p.thumbnail || null) as string | null,
      counted: tracked.length > 0, stocked, value: cost != null ? Math.round(cost * stocked) : null,
      expiry: validExpiry(p.metadata?.kc_expiry) ? (p.metadata.kc_expiry as string) : null,
      sold: soldUnits.get(p.id) || 0,
      // the dated deliveries of this product that still count (lib/batches.ts)
      batches: ((p.variants || []) as any[]).flatMap((v) => batchesSince(batches.get(v.id), p.metadata?.kc_expiry_at)),
    }
  })
  // One line per expiry date still on the shelf: a product bought twice can have old pieces expiring behind new ones.
  // A product whose stock is not counted shows its own date, with no piece count.
  const dated = shelf.flatMap((p) => p.counted
    ? batchesLeft(p.stocked, p.batches, p.expiry).map((b) => ({ ...p, expiry: b.expiry, pieces: b.quantity as number | null }))
    : p.expiry ? [{ ...p, pieces: null as number | null }] : []
  ).map((p) => ({ ...p, batches: undefined, days: daysToExpiry(p.expiry!, todayDay) })).sort((a, b) => a.days - b.days)
  const attention = {
    expired: dated.filter((p) => p.days < 0).slice(0, 8),
    expiring: dated.filter((p) => p.days >= 0 && p.days <= EXPIRY_SOON_DAYS).slice(0, 8),
    expired_count: dated.filter((p) => p.days < 0).length,
    expiring_count: dated.filter((p) => p.days >= 0 && p.days <= EXPIRY_SOON_DAYS).length,
    with_expiry: shelf.filter((p) => p.expiry || p.batches.length).length,
    products: shelf.length,
    out: shelf.filter((p) => p.counted && p.stocked <= 0).sort((a, b) => b.sold - a.sold).slice(0, 8),
    out_count: shelf.filter((p) => p.counted && p.stocked <= 0).length,
    // money tied up in stock nobody bought in 30 days, biggest first
    not_selling: shelf.filter((p) => p.counted && p.stocked > 0 && p.sold === 0).sort((a, b) => (b.value || 0) - (a.value || 0)).slice(0, 8),
    not_selling_count: shelf.filter((p) => p.counted && p.stocked > 0 && p.sold === 0).length,
  }

  /* ---------- money right now ---------- */
  // cash on delivery still to come in: website orders that count as sales and have not been paid yet
  const unpaid = orders.filter((o) => !isCounterOrder(o) && !((o.payment_collections || []) as any[]).some((pc) => (pc.payments || []).some((p: any) => p.captured_at)))
  // what the stock on the shelf cost to buy: counted quantity x cost price, for products that have both
  let stockValue = 0, stockUnits = 0
  for (const v of variants as any[]) {
    const cost = costNow.get(v.id)
    const stocked = ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || []).reduce((n: number, l: any) => n + Number(l.stocked_quantity || 0), 0)
    if (cost != null && stocked > 0) { stockValue += cost * stocked; stockUnits += stocked }
  }
  const purchases = await readRows((skip, take) => service.listPurchases({}, { select: ["total", "paid"], skip, take }))
  const monthStart = `${dhakaDay(new Date()).slice(0, 7)}-01`
  const monthSpend = await readRows((skip, take) => service.listExpenses({ spent_on: { $gte: monthStart } } as any, { skip, take, select: ["amount"] }))
  const refundsToday = Object.values(await refundsSince(container, dhakaMidnight())).reduce((a, b) => a + b, 0)
  const refundsMonth = Object.values(await refundsSince(container, dhakaMidnight(DAYS - 1))).reduce((a, b) => a + b, 0)
  // what the products sold for, delivery charges left out (order.total carries them on website orders)
  const productSales = (list: any[]) => list.reduce((s, o) => s + ((o.items || []) as any[]).reduce((t, i) => t + Number(i.total || 0), 0), 0)
  const todayRow = days[days.length - 1]

  const month = since(DAYS - 1)
  const monthProfit = profit(month, true)
  // running costs entered on the Expenses page, for the same 30 days
  const spent = await readRows((skip, take) => service.listExpenses({ spent_on: { $gte: dhakaDay(dhakaMidnight(DAYS - 1)) } } as any, { skip, take, select: ["amount"] }))
  const expenses = spent.reduce((s, e) => s + Number(e.amount), 0)
  // stock thrown away in the same 30 days, at cost
  const writtenOff = (await listWriteOffs(container, DAYS)).loss
  const dues = await listDues(container)
  const byProfit = [...earned.values()].map((r) => ({ ...r, cost: Math.round(r.cost * 100) / 100, profit: Math.round((r.sales - r.cost) * 100) / 100 })).sort((a, b) => b.profit - a.profit)
  return {
    tax: await taxReport(container),
    attention,
    today_split: { online: todayRow.online, counter: todayRow.counter, refunds: Math.round(refundsToday * 100) / 100 },
    money: {
      drawer: (await cashState(container)).expected,
      cod_due: { total: unpaid.reduce((s, o) => s + Number(o.total), 0), orders: unpaid.length },
      supplier_due: purchases.reduce((s, p) => s + Number(p.total) - Number(p.paid), 0),
      // what customers who bought on credit still owe the shop
      customer_due: { total: dues.total, customers: dues.customers.length },
      expenses_month: monthSpend.reduce((s, e) => s + Number(e.amount), 0),
      stock_value: Math.round(stockValue), stock_units: stockUnits,
    },
    // orders of the last 30 days that did not become sales: cancelled, refused on the call, or returned by the courier
    lost: { orders: lost, all: (data as any[]).length },
    kpis: {
      net_today: netSales(productSales(onDay(0)), refundsToday),
      net_month: netSales(productSales(month), refundsMonth),
      orders_today: { all: onDay(0).length, counter: onDay(0).filter(isCounterOrder).length },
      // how website / app orders of the last 30 days turned out, cancelled ones included
      rates: orderRates((data as any[]).filter((o) => !isCounterOrder(o))),
    },
    // products still without a cost price: profit cannot be worked out for them
    setup: { products: costNow.size, without_cost: [...costNow.values()].filter((c) => c === null).length },
    profit: {
      today: profit(onDay(0)),
      week: profit(since(6)),
      month: monthProfit,
      // net = gross profit minus the running costs and the stock written off in the same 30 days
      expenses,
      written_off: writtenOff,
      net: netProfit(monthProfit.profit, expenses, writtenOff),
      costed: [...costNow.values()].filter((c) => c !== null).length,
      best: byProfit.slice(0, 6),
      // sold for less than they cost
      losing: byProfit.filter((r) => r.profit < 0).reverse().slice(0, 6),
    },
    today: sum(onDay(0)),
    yesterday: sum(onDay(1)),
    week: sum(since(6)),
    month: sum(month),
    month_counter: sum(month.filter(isCounterOrder)),
    days,
    waiting,
    support: { open, overdue },
    reviews_pending: reviews,
    top_products: [...sold.values()].sort((a, b) => b.units - a.units).slice(0, 6),
    stock: {
      counted: counted.length,
      out: counted.filter((v) => v.available <= 0).length,
      low: counted.filter((v) => v.available > 0 && v.available <= LOW).sort((a, b) => a.available - b.available).slice(0, 8),
    },
  }
}
