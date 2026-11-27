import { MedusaError } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./phone"
import { dueLeft, maxDiscount, spreadDiscount } from "./finance"
import { metaOf } from "./order-meta"

/**
 * Sales made at the shop counter. They are ordinary orders, built the same way as a website order (cart -> order),
 * so prices, promotions and the shared stock behave identically. What marks them is metadata.kc_channel = "counter":
 * no confirmation SMS, no call queue, no courier; paid and handed over on the spot.
 */
export const COUNTER = "counter"

export const COUNTER_PAYMENTS = ["cash", "bkash", "card"] as const

export type CounterPayment = (typeof COUNTER_PAYMENTS)[number]

// how a sale can be settled: the three ways money comes in, plus "due" (sold on credit, to be collected later)
export const SALE_PAYMENTS = [...COUNTER_PAYMENTS, "due"] as const

export type SalePayment = (typeof SALE_PAYMENTS)[number]

export const isCounterOrder = (o: { metadata?: Record<string, any> | null }) => metaOf(o).kc_channel === COUNTER

/**
 * How a counter sale was paid, per method. New sales carry it in metadata.kc_counter_parts ({ cash: 300, bkash: 200 });
 * older ones were always paid whole by metadata.kc_counter_payment. `paid` is the money recorded on the order.
 */
export const partsOf = (o: { metadata?: Record<string, any> | null }, paid: number): Record<string, number> =>
  metaOf(o).kc_counter_parts || { [metaOf(o).kc_counter_payment || "cash"]: paid }

const amounts = (list: unknown) => ((list || []) as any[]).reduce((s, x) => s + Number(x.amount || 0), 0)

/** What is still owed on one credit sale: the part sold on credit, less what was collected and what returns took off. */
export const dueLeftOn = (o: { metadata?: Record<string, any> | null }) => {
  const m = metaOf(o)
  return dueLeft(Number(m.kc_counter_parts?.due || 0), amounts(m.kc_due_paid), amounts((m.kc_returns || []).filter((r) => r.by === "due")))
}

/** At or under this many on the shelf, a product counts as running low. */
export const LOW_STOCK = 5

export type StockStatus = "in" | "low" | "out" | "uncounted"

/**
 * Every product with its shelf count, for the admin Stock page. "stocked" is what was last counted minus what has
 * shipped since; "reserved" is promised to orders that have not shipped yet; "available" is what can still be sold.
 */
/** What can be missing on a product, for the Inventory page's "missing" filter. */
export const STOCK_MISSING = ["cost", "barcode", "expiry"] as const

/** What one unit cost the shop to buy (variant.metadata.kc_cost), or null when it has not been entered. */
export const costOf = (v: { metadata?: Record<string, any> | null } | null | undefined) => {
  const n = Number(v?.metadata?.kc_cost)
  return v?.metadata?.kc_cost != null && v.metadata.kc_cost !== "" && Number.isFinite(n) && n >= 0 ? n : null
}

export type CounterSaleInput = {
  items: { variant_id: string; quantity: number }[]
  payment: SalePayment
  // a second method that took a fixed part of the total; `payment` takes the rest
  also?: { method: SalePayment; amount: number } | null
  phone?: string | null
  name?: string | null
  promo_code?: string | null
  transaction_id?: string | null
  discount?: number | null
  // one per sale attempt, made by the till: pressing Confirm again after a lost answer returns the sale that was made instead of making another
  sale_key?: string | null
}

/**
 * Set by the server, never taken from the browser. `discount_max_percent` comes from the login's role.
 * `offline` marks a sale that was already made at the counter while the internet was down (lib/offline.ts):
 * the goods and the money have changed hands, so checks that would refuse it are skipped and it is tagged.
 */
export type SaleLimits = { discount_max_percent?: number | null; offline?: { id: string; receipt: string; sold_at: string; charged: number } }

const TRX_FORMAT = /^[A-Z0-9]{8,12}$/

/**
 * The sale's own rules, checked before anything is built: a valid mobile number, credit only to a person, a well-formed
 * bKash transaction ID (an offline sale is exempt: the money has already changed hands). Throws a MedusaError.
 */
export function checkSale(input: Pick<CounterSaleInput, "payment" | "also" | "phone" | "transaction_id">, limits: SaleLimits = {}) {
  const phone = input.phone ? normalizeBdPhone(input.phone) : null
  if (input.phone && !phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That mobile number is not valid (01XXXXXXXXX)")
  const methods = [input.payment, input.also?.method].filter(Boolean) as SalePayment[]
  // credit is given to a person: without a number there is nobody to collect from
  if (methods.includes("due") && !phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the customer's mobile number to sell on credit")
  // bKash: the sale is tied to the transaction the customer shows, so the money can be matched in the bKash statement
  const trx = (input.transaction_id || "").trim().toUpperCase()
  const needsTrx = methods.includes("bkash") && !limits.offline
  if (needsTrx && !TRX_FORMAT.test(trx)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the bKash transaction ID from the customer's payment message (letters and numbers, like AGK7X2L9QP)")
  return { phone, methods, trx, needsTrx }
}

/** One payment pays for one sale: the order that already used this bKash transaction ID, if any (`exceptOrderId` = the sale being edited). */
export const findUsedTrx = <T extends { id: string; metadata?: Record<string, any> | null }>(recent: T[], trx: string, exceptOrderId?: string) =>
  recent.find((o) => o.id !== exceptOrderId && o.metadata?.kc_counter_trx === trx)

export const usedTrxMessage = (o: { display_id?: number }) => `This bKash transaction ID was already used for sale KC-${o.display_id}`

/**
 * A discount given at the till, as the line adjustments to add: shared over the lines by value (spreadDiscount), refused when it
 * is more than the sale or more than the login may give (`maxPercent`, from the role, never from the browser). `total` of a line is
 * its price times quantity less what a promo code already took off. When shelf prices include tax, so does the discount: ৳15 off
 * means the customer pays ৳15 less; without the flag the tax is added to the discount and ৳15 takes ৳17.25 off at 15% VAT.
 */
export function planDiscount(lines: { id: string; inclusive: boolean; total: number }[], discount: number, maxPercent?: number | null) {
  if (!lines.length || lines.some((l) => !Number.isFinite(l.total))) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Could not work out the sale total for the discount. The sale was not made.")
  const worth = lines.reduce((s, l) => s + l.total, 0)
  if (discount > worth) throw new MedusaError(MedusaError.Types.INVALID_DATA, `The discount (৳${discount}) is more than the sale (৳${worth})`)
  if (maxPercent != null && discount > maxDiscount(worth, maxPercent))
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This login can give up to ${maxPercent}% off (৳${maxDiscount(worth, maxPercent)} on this sale). Ask the owner for more.`)
  const shares = spreadDiscount(lines.map((l) => l.total), discount)
  return lines.map((l, i) => ({ item_id: l.id, amount: shares[i], code: "COUNTER", description: "Discount at the counter", is_tax_inclusive: l.inclusive })).filter((a) => a.amount > 0)
}

/** What a receipt or invoice barcode / QR code holds: KC209 (also typed as KC-209, #209 or 209). */
export const receiptNumber = (code: string) => Number(/^(?:KC-?|#)?(\d{1,9})$/i.exec(String(code).trim())?.[1] || 0) || null
