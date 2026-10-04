import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./bd"
import { costOf, isCounterOrder } from "./counter"
import { countsAsSale, grossProfit, netProfit, ProfitLine } from "./finance"
import { kc } from "./reviews"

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
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "created_at", "total", "status", "metadata", "items.product_title", "items.title", "items.quantity", "items.unit_price", "items.thumbnail",
      "items.id", "items.variant_id", "items.total", "items.detail.return_requested_quantity", "items.detail.return_received_quantity"],
    filters: { created_at: { $gte: dhakaMidnight(DAYS - 1) } } as any,
    // ponytail: reads a month of orders and adds them up in memory; fine to a few thousand orders a month, then aggregate in SQL
    pagination: { take: 5000, order: { created_at: "DESC" } },
  })
  // cancelled orders, refused calls and parcels the courier brought back are not sales
  const orders = (data as any[]).filter(countsAsSale)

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
  for (const o of orders) {
    if (isCounterOrder(o)) continue
    const m = o.metadata || {}
    if ((m.kc_confirmation || "pending") === "pending") waiting.to_confirm++
    else if (m.kc_confirmation === "confirmed" && !m.kc_courier) waiting.to_ship++
    else if (m.kc_courier && !["delivered", "cancelled"].includes(m.kc_courier.status)) waiting.in_transit++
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
  const { data: costs } = await query.graph({ entity: "variant", fields: ["id", "metadata"], pagination: { take: 5000 } })
  const costNow = new Map((costs as any[]).map((v) => [v.id, costOf(v)]))
  // The cost saved at the time of sale. Read from the line items themselves: an order read returns the versioned
  // order-item metadata instead, which does not carry what the order.placed subscriber wrote.
  const { data: lines } = await query.graph({
    entity: "order_line_item",
    fields: ["id", "metadata"],
    filters: { created_at: { $gte: new Date(dhakaMidnight(DAYS - 1).getTime() - 60_000) } } as any,
    pagination: { take: 20000 },
  })
  const costThen = new Map((lines as any[]).map((l) => [l.id, costOf(l)]))
  const earned = new Map<string, { title: string; thumbnail: string | null; units: number; sales: number; cost: number }>()
  const profit = (list: any[], perProduct = false) => {
    const lines: ProfitLine[] = []
    for (const o of list) for (const i of o.items || []) {
      const pieces = Number(i.quantity) - Number(i.detail?.return_requested_quantity || 0) - Number(i.detail?.return_received_quantity || 0)
      if (pieces <= 0) continue
      const unitCost = costThen.get(i.id) ?? costNow.get(i.variant_id) ?? null
      const sales = Number(i.total) // discounts included; already covers only the pieces not returned
      lines.push({ sales, pieces, unitCost })
      if (perProduct && unitCost !== null) {
        const title = i.product_title || i.title
        const row = earned.get(title) || { title, thumbnail: i.thumbnail || null, units: 0, sales: 0, cost: 0 }
        row.units += pieces; row.sales += sales; row.cost += unitCost * pieces
        earned.set(title, row)
      }
    }
    return grossProfit(lines)
  }

  const { data: variants } = await query.graph({
    entity: "variant",
    fields: ["id", "allow_backorder", "product.id", "product.title", "product.thumbnail", "product.status", "inventory_items.required_quantity", "inventory_items.inventory.location_levels.available_quantity"],
    filters: { manage_inventory: true } as any,
    pagination: { take: 2000 },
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

  const month = since(DAYS - 1)
  const monthProfit = profit(month, true)
  // running costs entered on the Expenses page, for the same 30 days
  const spent = await service.listExpenses({ spent_on: { $gte: dhakaDay(dhakaMidnight(DAYS - 1)) } } as any, { take: 5000, select: ["amount"] })
  const expenses = spent.reduce((s, e) => s + Number(e.amount), 0)
  const byProfit = [...earned.values()].map((r) => ({ ...r, cost: Math.round(r.cost * 100) / 100, profit: Math.round((r.sales - r.cost) * 100) / 100 })).sort((a, b) => b.profit - a.profit)
  return {
    profit: {
      today: profit(onDay(0)),
      week: profit(since(6)),
      month: monthProfit,
      // net = gross profit minus the running costs of the same 30 days
      expenses,
      net: netProfit(monthProfit.profit, expenses),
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
