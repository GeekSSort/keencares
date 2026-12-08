/**
 * The Order map's colours: which measure a place is coloured by, and the step of the scale its value falls in.
 * Amounts (orders, sales, average) use a blue scale; the bad-news rates (cancelled, returned) an orange one; both go light to
 * dark (more is darker) and both were taken from the dataviz palette's sequential ramps. A place with no orders, or with too
 * few for a rate to mean anything, is grey and says so. Pure, checked by __tests__/order-map-scale.unit.spec.ts.
 */

export type Metric = "orders" | "sales" | "cancel_rate" | "return_rate" | "average"

export type PlaceStat = {
  orders: number; sales: number; kept: number; cancelled: number; returned: number; delivered: number; open: number
  cod: number; prepaid: number; cancel_rate: number; return_rate: number; delivered_rate: number; average: number
  top_categories: { name: string; count: number }[]; top_products: { title: string; quantity: number }[]
}

export const BLUE = ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"]
export const ORANGE = ["#fde0cc", "#f9b98f", "#f47230", "#c4531c", "#8a3510"]
export const EMPTY = "#e3e6ea"

/** Below these counts a rate or an average is not shown: one cancelled order out of two is not a "50% cancel rate". */
export const MIN_ORDERS = 5

export const isRate = (m: Metric) => m === "cancel_rate" || m === "return_rate"
export const rampOf = (m: Metric) => (isRate(m) ? ORANGE : BLUE)

/** The value of a measure for a place, or null when there are too few orders to judge it. */
export function valueOf(s: PlaceStat | undefined, m: Metric): number | null {
  if (!s || !s.orders) return null
  if (m === "cancel_rate") return s.orders >= MIN_ORDERS ? s.cancel_rate : null
  if (m === "return_rate") return s.delivered + s.returned >= MIN_ORDERS ? s.return_rate : null
  if (m === "average") return s.kept >= MIN_ORDERS ? s.average : null
  return s[m]
}

/** Rates have fixed steps (so 30% always looks alarming). Amounts are split by thirds of the largest value going down
 *  (1/81, 1/27, 1/9, 1/3 of it): orders pile up in Dhaka, and an even split left every other district in the palest step. */
const RATE_STEPS = [5, 10, 20, 30] // %: under 5, 5-10, 10-20, 20-30, 30 and more

/** The upper edges of the first four steps; the fifth step is everything above. */
export function stepsFor(m: Metric, values: number[]): number[] {
  if (isRate(m)) return RATE_STEPS
  const max = Math.max(0, ...values)
  if (!max) return [0, 0, 0, 0]
  return [1 / 81, 1 / 27, 1 / 9, 1 / 3].map((f) => roundNice(max * f))
}

function roundNice(n: number) {
  if (n < 10) return Math.ceil(n)
  const p = Math.pow(10, Math.floor(Math.log10(n)) - 1)
  return Math.ceil(n / p) * p
}

/** Which step (0 to 4) a value falls in. */
export function stepOf(value: number, steps: number[]): number {
  const i = steps.findIndex((edge) => value < edge)
  return i === -1 ? steps.length : i
}

export function colourOf(value: number | null, m: Metric, steps: number[]): string {
  return value === null ? EMPTY : rampOf(m)[stepOf(value, steps)]
}
