import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay } from "./bd"
import { countsAsSale, taxDue } from "./finance"
import { kc } from "./reviews"
import { getTax } from "./tax"

const monthOf = (d: Date) => dhakaDay(d).slice(0, 7)
const previous = (ym: string) => { const [y, m] = ym.split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}` }

/**
 * Tax for this calendar month and the last one: what was collected from customers (order.tax_total of every
 * order that counts as a sale, after returns), what was paid to suppliers (the tax on purchases), and the
 * difference owed. Months are Dhaka months, the way a return is filed.
 */
export async function taxReport(container: MedusaContainer) {
  const settings = await getTax(container)
  const thisMonth = monthOf(new Date())
  const lastMonth = previous(thisMonth)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "created_at", "status", "metadata", "total", "tax_total"],
    // a little before the 1st in UTC, then cut precisely by Dhaka month below
    filters: { created_at: { $gte: new Date(new Date(`${lastMonth}-01T00:00:00Z`).getTime() - 24 * 3600_000) } } as any,
    // ponytail: two months of orders added up in memory; fine to a few thousand a month
    pagination: { take: 10000 },
  })
  const purchases = await kc(container).listPurchases({ bought_on: { $gte: `${lastMonth}-01` } } as any, { select: ["bought_on", "tax"], take: 5000 })
  const period = (ym: string) => {
    const sales = (data as any[]).filter((o) => countsAsSale(o) && monthOf(new Date(o.created_at)) === ym)
    const collected = Math.round(sales.reduce((s, o) => s + Number(o.tax_total || 0), 0) * 100) / 100
    const paid = Math.round(purchases.filter((p) => p.bought_on.slice(0, 7) === ym).reduce((s, p) => s + Number(p.tax || 0), 0) * 100) / 100
    const gross = Math.round(sales.reduce((s, o) => s + Number(o.total || 0), 0) * 100) / 100
    return { month: ym, orders: sales.length, sales: gross, collected, paid, ...taxDue(collected, paid) }
  }
  return { settings, this_month: period(thisMonth), last_month: period(lastMonth) }
}
