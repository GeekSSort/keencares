import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./dates"
import { isCounterOrder, partsOf } from "./counter-rules"
import { movesSince } from "./counter-sale"
import { drawer } from "./finance"
import { kc } from "./kc-service"
import { readOrders } from "./order-feed"
import { withKeyLock } from "./key-lock"
import { paidOutSince } from "./drawer-payouts"

/**
 * What should be in the cash drawer right now: what the last closing left in it, plus cash taken at the counter
 * since then (the cash part of each sale, plus cash collected from customers who owed), minus cash refunds given
 * since then and cash paid out of the drawer (suppliers, expenses). The first closing ever starts from this morning with ৳0.
 */
export async function cashState(container: MedusaContainer, until?: Date) {
  const service = kc(container)
  const [last] = await service.listCashClosings({}, { order: { created_at: "DESC" }, take: 1 })
  const since = last ? new Date(last.created_at) : dhakaMidnight()
  const data = await readOrders(container, {
    fields: ["id", "status", "metadata", "payment_collections.payments.amount", "payment_collections.payments.captured_at"],
    filters: { created_at: until ? { $gte: since, $lt: until } : { $gte: since } },
  })
  // the money taken at the till is the payment amount; order.total drops later if items are returned
  const paidOn = (o: any) => ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at).reduce((t, p) => t + Number(p.amount), 0)
  const cashOf = (o: any) => Number(partsOf(o, paidOn(o)).cash || 0)
  const sales = (data as any[]).filter((o) => isCounterOrder(o) && o.status !== "canceled" && cashOf(o) > 0)
  const moves = await movesSince(container, since, until)
  const cash_collected = Math.round((moves.collected.cash || 0) * 100) / 100
  const cash_sales = Math.round(sales.reduce((s, o) => s + cashOf(o), 0) * 100) / 100
  const cash_refunds = Math.round((moves.refunds.cash || 0) * 100) / 100
  const opening = Number(last?.carried || 0)
  const paid_out = await paidOutSince(container, since, until)
  return { since, opening, cash_sales, sales: sales.length, cash_collected, cash_refunds, paid_out, expected: drawer(opening, cash_sales + cash_collected, cash_refunds, undefined, paid_out).expected, last_closed_at: last?.created_at || null }
}

/**
 * Saves a count of the drawer. The figures are worked out again here, never taken from the browser.
 *
 * One closing at a time, with a clean cutoff. The figures used to be read and the closing row inserted with its own "now" as its time, so a sale
 * made in between was older than the closing and newer than the figures: counted in neither this closing nor the next (the next one starts at the
 * closing's time). Now the cutoff is taken first, only what happened before it is counted, and the closing is stamped with that cutoff, so
 * everything after it belongs to the next closing. A second press of the same closing a moment later (same count, same login) returns the first.
 */
export const closeCash = async (container: MedusaContainer, input: { counted: number; carried: number; note?: string | null }, staffId?: string) => (await closeCashDetailed(container, input, staffId)).closing

/** As `closeCash`, and says whether this was the same closing pressed again (the owner is not told twice). */
export function closeCashDetailed(container: MedusaContainer, input: { counted: number; carried: number; note?: string | null }, staffId?: string) {
  return withKeyLock("cash-closing", async () => {
    const service = kc(container)
    const [last] = await service.listCashClosings({}, { order: { created_at: "DESC" }, take: 1 })
    if (last && sameClosingAgain(last, input, staffId, Date.now())) return { closing: last, again: true }
    const cutoff = new Date()
    const s = await cashState(container, cutoff)
    const closing = await service.createCashClosings({
      // the record is in whole taka, like the count itself; the exact figures stay on the orders
      day: dhakaDay(cutoff), opening: Math.round(s.opening), cash_sales: Math.round(s.cash_sales + s.cash_collected), cash_refunds: Math.round(s.cash_refunds), paid_out: Math.round(s.paid_out), expected: s.expected,
      counted: input.counted, difference: drawer(s.opening, s.cash_sales + s.cash_collected, s.cash_refunds, input.counted, s.paid_out).difference as number, carried: Math.min(input.carried, input.counted),
      note: input.note || null, closed_by: staffId || null, created_at: cutoff,
    } as any)
    return { closing, again: false }
  })
}

/** Pure: is this the same closing pressed twice (same count, same carry, same login, within a minute of the first)? */
export function sameClosingAgain(last: { created_at: unknown; counted: unknown; carried: unknown; closed_by?: unknown }, input: { counted: number; carried: number }, staffId: string | undefined, now: number): boolean {
  return now - new Date(last.created_at as string).getTime() < 60_000 && Number(last.counted) === input.counted && Number(last.carried) === Math.min(input.carried, input.counted) && (last.closed_by || null) === (staffId || null)
}

export const cashHistory = (container: MedusaContainer) => kc(container).listCashClosings({}, { order: { created_at: "DESC" }, take: 14 })

/** Corrects the most recent closing (a miscount, or the wrong amount left in the drawer). Older ones are history and stay. */
export async function editLastClosing(container: MedusaContainer, id: string, input: { counted: number; carried: number; note?: string | null }) {
  const service = kc(container)
  const [last] = await service.listCashClosings({}, { order: { created_at: "DESC" }, take: 1 })
  if (!last || last.id !== id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only the most recent closing can be corrected")
  return service.updateCashClosings({ id, counted: input.counted, difference: input.counted - Number(last.expected), carried: Math.min(input.carried, input.counted), note: input.note || null } as any)
}
