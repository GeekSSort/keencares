/**
 * Every money formula of the shop, in one place, as plain functions with no database in them.
 * They are checked by src/lib/__tests__/finance.unit.spec.ts (yarn test:unit). Amounts are taka.
 *
 *   sales          = value of orders that count (see countsAsSale), after returns
 *   gross profit   = product sales - cost of the same pieces        (delivery fees are in neither)
 *   margin         = gross profit / product sales
 *   net profit     = gross profit - expenses of the same period
 *   average cost   = (on shelf x old cost + bought x new cost) / (on shelf + bought)
 *   refund         = share of what the customer paid for the line, for the pieces brought back (exact, to the paisa)
 *   drawer         = left last time + cash taken - cash refunded, in whole taka;  difference = counted - drawer
 *
 * Prices are whole taka, but a percentage discount can leave paisa on an order (3 x ৳195 less 7% = ৳544.05).
 * The books keep those paisa exactly, so paid, refunded and profit always add up. Only the drawer is rounded to
 * whole taka, because that is all a cashier can count.
 *   owed supplier  = purchase total - paid
 */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** An order counts as a sale unless it was cancelled, the customer said no on the call, or the parcel came back. */
export function countsAsSale(o: { status?: string | null; metadata?: Record<string, any> | null }) {
  const m = o.metadata || {}
  return o.status !== "canceled" && m.kc_confirmation !== "cancelled" && m.kc_courier?.status !== "cancelled"
}

/**
 * The cost price after a delivery: the average of what is on the shelf and what arrived, weighted by quantity.
 * With nothing on the shelf, or no cost known before, it is simply the new buying price. Kept to 2 decimals.
 */
export function averageCost(onShelf: number, oldCost: number | null, bought: number, newCost: number) {
  if (oldCost === null || onShelf <= 0) return round2(newCost)
  return round2((onShelf * oldCost + bought * newCost) / (onShelf + bought))
}

/** What a purchase costs in whole taka. */
export const purchaseTotal = (lines: { quantity: number; cost: number }[]) => Math.round(lines.reduce((s, l) => s + l.quantity * l.cost, 0))

/**
 * Money to give back for `quantity` pieces of one order line. `lineTotal` is what the customer paid for the
 * `remaining` pieces not yet returned (discounts included). Worked out on the whole line and kept to the paisa,
 * so what is refunded over several visits adds up to exactly what was paid.
 */
export function lineRefund(lineTotal: number, remaining: number, quantity: number) {
  if (remaining <= 0 || quantity <= 0) return 0
  return round2((lineTotal * Math.min(quantity, remaining)) / remaining)
}

/** The refund for a whole return: the lines added up, never more than was paid and not yet refunded. */
export function refundTotal(lines: { lineTotal: number; remaining: number; quantity: number }[], paid: number, alreadyRefunded: number) {
  const wanted = lines.reduce((s, l) => s + lineRefund(l.lineTotal, l.remaining, l.quantity), 0)
  return round2(Math.max(0, Math.min(wanted, paid - alreadyRefunded)))
}

export type ProfitLine = { sales: number; pieces: number; unitCost: number | null }
export type Profit = { sales: number; cost: number; profit: number; margin: number; units: number; unknown_units: number; unknown_sales: number }

/**
 * Gross profit over order lines. `sales` and `pieces` are after returns. A line whose product has no cost price
 * cannot be judged: it is left out of sales, cost and profit and reported separately, never treated as free.
 * Margin is a whole percent of sales.
 */
export function grossProfit(lines: ProfitLine[]): Profit {
  const p: Profit = { sales: 0, cost: 0, profit: 0, margin: 0, units: 0, unknown_units: 0, unknown_sales: 0 }
  for (const l of lines) {
    if (l.pieces <= 0) continue
    if (l.unitCost === null) { p.unknown_units += l.pieces; p.unknown_sales += l.sales; continue }
    p.units += l.pieces
    p.sales += l.sales
    p.cost += l.unitCost * l.pieces
  }
  p.sales = round2(p.sales); p.cost = round2(p.cost); p.unknown_sales = round2(p.unknown_sales)
  p.profit = round2(p.sales - p.cost)
  p.margin = p.sales ? Math.round((p.profit / p.sales) * 100) : 0
  return p
}

/** What is left after the running costs of the same period. */
export const netProfit = (gross: number, expenses: number) => round2(gross - expenses)

/** What the cash drawer should hold, in whole taka, and how far the count is from it (negative = short). */
export function drawer(opening: number, cashTaken: number, cashRefunded: number, counted?: number) {
  const expected = Math.round(opening + cashTaken - cashRefunded)
  return { expected, difference: counted === undefined ? null : counted - expected }
}

/** Change to hand back at the till (negative = the customer still owes). */
export const changeDue = (received: number, total: number) => round2(received - total)
