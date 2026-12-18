import { metaOf } from "./order-meta"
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
 *   till discount  = a taka amount shared over the lines by their value; the shares add up to it exactly
 *   tax in a price = price x rate / (100 + rate) when prices include it;  price x rate / 100 when it is added on top
 *   tax to pay     = tax collected from customers - tax paid to suppliers on purchases (never below zero to pay)
 *   split payment  = a second method takes a fixed part; the main method takes the rest; the parts add up to the total
 *   customer owes  = sold on credit - collected since - taken off by returns (never below zero)
 *   written off    = pieces thrown away x their cost price; it comes off net profit like an expense
 *   discount limit = a cashier may give up to a percent of the sale, rounded down to whole taka
 */

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** An order counts as a sale unless it was cancelled, the customer said no on the call, or the parcel came back. */
export function countsAsSale(o: { status?: string | null; metadata?: Record<string, any> | null }) {
  const m = metaOf(o)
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

/** What is left after the running costs and the stock thrown away in the same period. */
export const netProfit = (gross: number, expenses: number, writtenOff = 0) => round2(gross - expenses - writtenOff)

/** What stock that was thrown away (damaged, expired, lost) cost the shop. Pieces with no cost price count as ৳0. */
export const writeOffLoss = (rows: { quantity: number; cost: number | null }[]) => round2(rows.reduce((s, r) => s + r.quantity * (r.cost ?? 0), 0))

/**
 * How a sale's total was paid, per method. `also` is a second method that took a fixed part (cash ৳300 of a
 * ৳500 sale, the rest by bKash); the main method takes whatever is left. The parts always add up to the total.
 * "due" as a method means sold on credit: no money came in for that part.
 */
export function splitPayment(total: number, main: string, also?: { method: string; amount: number } | null): Record<string, number> {
  const second = also && also.method !== main ? round2(Math.max(0, Math.min(also.amount, total))) : 0
  const parts: Record<string, number> = {}
  if (round2(total - second) > 0 || !second) parts[main] = round2(total - second)
  if (second > 0) parts[also!.method] = second
  return parts
}

/** What a customer still owes on a credit sale. */
export const dueLeft = (due: number, collected: number, takenOffByReturns: number) => round2(Math.max(0, due - collected - takenOffByReturns))

/** The most a cashier may take off a sale worth `worth`: a percent of it in whole taka; null = no limit. */
export const maxDiscount = (worth: number, percent: number | null) => (percent === null ? worth : Math.floor((worth * Math.max(0, percent)) / 100))

/** What the cash drawer should hold, in whole taka, and how far the count is from it (negative = short). */
export function drawer(opening: number, cashTaken: number, cashRefunded: number, counted?: number, paidOut = 0) {
  const expected = Math.round(opening + cashTaken - cashRefunded - paidOut)
  return { expected, difference: counted === undefined ? null : counted - expected }
}

/** Change to hand back at the till (negative = the customer still owes). */
export const changeDue = (received: number, total: number) => round2(received - total)

/**
 * Shares a discount given at the till over the sale's lines, in proportion to each line's value, to the paisa.
 * The last line takes whatever is left, so the shares always add up to exactly the discount.
 * A discount larger than the sale is cut down to the sale.
 */
export function spreadDiscount(lineTotals: number[], discount: number) {
  const sum = lineTotals.reduce((s, t) => s + t, 0)
  const give = Math.max(0, Math.min(discount, sum))
  if (!give || !sum) return lineTotals.map(() => 0)
  let left = give
  return lineTotals.map((t, i) => {
    const share = i === lineTotals.length - 1 ? round2(left) : Math.min(round2(left), round2((give * t) / sum))
    left -= share
    return share
  })
}

/** The tax inside (or on top of) an amount. `included`: the amount already contains the tax. */
export function taxPart(amount: number, rate: number, included: boolean) {
  if (rate <= 0 || amount <= 0) return 0
  return round2(included ? (amount * rate) / (100 + rate) : (amount * rate) / 100)
}

/**
 * What the shop owes the tax office for a period: tax collected on sales less tax paid on purchases.
 * When more was paid than collected nothing is owed, and the difference is a credit to carry forward.
 */
export function taxDue(collected: number, paidOnPurchases: number) {
  const net = round2(collected - paidOnPurchases)
  return { to_pay: Math.max(0, net), credit: Math.max(0, -net) }
}

/** Net sales: what the products sold for (delivery charges not counted) less the money given back. */
export const netSales = (productSales: number, refunds: number) => round2(productSales - refunds)

type DeskOrder = { status?: string | null; metadata?: Record<string, any> | null }
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null)
/**
 * How website / app orders turn out (counter sales are finished at the till and are left out by the caller):
 *  - confirmation: of the orders answered on the call, the share confirmed (still waiting is not counted)
 *  - delivery: of the parcels whose trip is over, the share delivered rather than brought back
 *  - cancellation: of all orders placed, the share cancelled (on the call, on Medusa's order page, or by the courier)
 * A rate is null when there is nothing to divide by yet, so the page can say "no orders yet" instead of 0%.
 */
export function orderRates(orders: DeskOrder[]) {
  let confirmed = 0, refused = 0, delivered = 0, returned = 0, cancelled = 0
  for (const o of orders) {
    const m = o.metadata || {}
    const courier = m.kc_courier?.status
    const answer = o.status === "canceled" && m.kc_confirmation !== "confirmed" ? "cancelled" : m.kc_confirmation
    if (answer === "confirmed") confirmed++
    else if (answer === "cancelled") refused++
    if (courier === "delivered") delivered++
    else if (courier === "cancelled") returned++
    if (!countsAsSale(o)) cancelled++
  }
  return {
    placed: orders.length, confirmed, refused, delivered, returned, cancelled,
    confirmation_rate: pct(confirmed, confirmed + refused),
    delivery_rate: pct(delivered, delivered + returned),
    cancellation_rate: pct(cancelled, orders.length),
  }
}

/**
 * An automatic sale's price for one product: the regular selling price less a percent or a taka amount, rounded to
 * whole taka (the shop's prices are whole taka), never below ৳1 and never above the regular price. null when the
 * sale would not lower the price at all, so the product is left out of the sale.
 */
export function salePrice(regular: number, kind: "percentage" | "fixed", amount: number) {
  const raw = kind === "percentage" ? regular * (1 - amount / 100) : regular - amount
  const price = Math.min(Math.max(Math.round(raw), 1), regular)
  return price < regular ? price : null
}

/** What each taka of advertising brought in: sales that count / ad spend. null while nothing was spent (no ratio to show). */
export const roas = (sales: number, spend: number) => (spend > 0 ? round2(sales / spend) : null)
/** What one order that stayed cost in advertising. null when no order stayed. */
export const costPerOrder = (spend: number, orders: number) => (orders > 0 ? round2(spend / orders) : null)
