import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./bd"
import { isCounterOrder, refundsSince } from "./counter"
import { drawer } from "./finance"
import { kc } from "./reviews"

/**
 * What should be in the cash drawer right now: what the last closing left in it, plus cash taken at the counter
 * since then, minus cash refunds given since then. The first closing ever starts from this morning with ৳0.
 */
export async function cashState(container: MedusaContainer) {
  const service = kc(container)
  const [last] = await service.listCashClosings({}, { order: { created_at: "DESC" }, take: 1 })
  const since = last ? new Date(last.created_at) : dhakaMidnight()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "status", "metadata", "payment_collections.payments.amount", "payment_collections.payments.captured_at"],
    filters: { created_at: { $gte: since } } as any,
    pagination: { take: 5000 },
  })
  // the money taken at the till is the payment amount; order.total drops later if items are returned
  const sales = (data as any[]).filter((o) => isCounterOrder(o) && o.metadata.kc_counter_payment === "cash" && o.status !== "canceled")
  const cash_sales: number = sales.reduce((s, o) => s + ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at).reduce((t, p) => t + Number(p.amount), 0), 0)
  const cash_refunds = Math.round(((await refundsSince(container, since)).cash || 0) * 100) / 100
  const opening = Number(last?.carried || 0)
  return { since, opening, cash_sales: Math.round(cash_sales * 100) / 100, sales: sales.length, cash_refunds, expected: drawer(opening, cash_sales, cash_refunds).expected, last_closed_at: last?.created_at || null }
}

/** Saves a count of the drawer. The figures are worked out again here, never taken from the browser. */
export async function closeCash(container: MedusaContainer, input: { counted: number; carried: number; note?: string | null }, staffId?: string) {
  const s = await cashState(container)
  return kc(container).createCashClosings({
    // the record is in whole taka, like the count itself; the exact figures stay on the orders
    day: dhakaDay(new Date()), opening: Math.round(s.opening), cash_sales: Math.round(s.cash_sales), cash_refunds: Math.round(s.cash_refunds), expected: s.expected,
    counted: input.counted, difference: drawer(s.opening, s.cash_sales, s.cash_refunds, input.counted).difference as number, carried: Math.min(input.carried, input.counted),
    note: input.note || null, closed_by: staffId || null,
  } as any)
}

export const cashHistory = (container: MedusaContainer) => kc(container).listCashClosings({}, { order: { created_at: "DESC" }, take: 14 })
