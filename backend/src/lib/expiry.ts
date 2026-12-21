/**
 * Expiry dates. A pack is printed with a month ("EXP 03/2027"), stored as "YYYY-MM" in product.metadata.kc_expiry.
 * It is good until the last day of that month. "Soon" is inside the next 90 days: time to sell it or send it back.
 */
export const EXPIRY_SOON_DAYS = 90
export type ExpiryState = "expired" | "soon" | "ok"

export const validExpiry = (ym: unknown): ym is string => typeof ym === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(ym)

/** Days from `today` (a "YYYY-MM-DD" day) to the last day of the expiry month; negative once it has passed. */
export function daysToExpiry(ym: string, today: string) {
  const [y, m] = ym.split("-").map(Number)
  const lastDay = Date.UTC(y, m, 0) // day 0 of the next month = last day of this one
  const [ty, tm, td] = today.split("-").map(Number)
  return Math.round((lastDay - Date.UTC(ty, tm - 1, td)) / 86_400_000)
}

export function expiryState(ym: string, today: string): ExpiryState {
  const days = daysToExpiry(ym, today)
  return days < 0 ? "expired" : days <= EXPIRY_SOON_DAYS ? "soon" : "ok"
}

export type Batch = { expiry: string; quantity: number }

/**
 * Which expiry dates are still on the shelf. `batches` are the dated deliveries of a product; `stock` is what is
 * on the shelf now; `base` is the product's own expiry (for pieces no dated delivery explains).
 * The shop is assumed to sell the oldest first, so what is left belongs to the newest dates.
 * Returns the dates still on the shelf with how many pieces each, soonest first.
 */
export function batchesLeft(stock: number, batches: Batch[], base: string | null): Batch[] {
  let left = Math.max(0, Math.floor(stock))
  const out = new Map<string, number>()
  for (const b of [...batches].sort((x, y) => y.expiry.localeCompare(x.expiry))) {
    if (left <= 0) break
    const take = Math.min(left, b.quantity)
    if (take > 0) out.set(b.expiry, (out.get(b.expiry) || 0) + take)
    left -= take
  }
  if (left > 0 && base) out.set(base, (out.get(base) || 0) + left)
  return [...out.entries()].map(([expiry, quantity]) => ({ expiry, quantity })).sort((x, y) => x.expiry.localeCompare(y.expiry))
}

/**
 * What the till's bag says about a product's date: the soonest date still on the shelf, when it has passed or is
 * close (null when it is fine or unknown). Uncounted stock has no batches to weigh, so its own date stands.
 * It is a warning, not a refusal: the shop sells the oldest first, but the pack in the cashier's hand may be a newer one.
 */
export function tillExpiry(stock: number | null, batches: Batch[], base: string | null, today: string): { month: string; state: "expired" | "soon" } | null {
  const dates = stock === null ? (base ? [base] : []) : batchesLeft(stock, batches, base).map((b) => b.expiry)
  const first = dates.filter(validExpiry).sort()[0]
  if (!first) return null
  const state = expiryState(first, today)
  return state === "ok" ? null : { month: first, state }
}
