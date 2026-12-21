import { MedusaContainer } from "@medusajs/framework/types"
import { orderMatch, orderValue, transactionId, type AdOrder } from "./ad-events"
import { googlePhone } from "./ad-match"
import { isCounterOrder } from "./counter-rules"
import { readOrders } from "./order-feed"
import { stageOf } from "./order-lifecycle"
import { sha256 } from "./tokens"

/**
 * Files the ad team downloads from admin Shop settings > Ads and analytics tags (plan 10 and 11):
 *   - customer lists for Meta Custom Audiences and Google Customer Match, every personal field SHA-256 hashed (both platforms accept hashed
 *     lists, so no phone number leaves the shop readable): `delivered` (people who received and paid: the seed of a look-alike audience and
 *     the "already bought" exclusion), `cancelled` (cancelled or refused at the door: exclude them from prospecting), `all` (every website buyer);
 *   - a Google Ads conversion adjustments file: a RETRACT for every website order cancelled or returned, so Google's bidding learns from orders
 *     that were really paid for (cash on delivery makes many "purchases" vanish).
 * Counter sales are left out (no consent to advertise). Pure builders tested in __tests__/ad-exports.unit.spec.ts.
 */
export type ListKind = "delivered" | "cancelled" | "all"
export type ListFormat = "meta" | "google"

const h = (v?: string) => (v ? sha256(v.trim().toLowerCase()) : "")
const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
const csv = (rows: string[][]) => rows.map((r) => r.map(cell).join(",")).join("\n") + "\n"

export function wanted(kind: ListKind, stage: string) {
  if (kind === "delivered") return stage === "delivered"
  if (kind === "cancelled") return stage === "cancelled" || stage === "returned"
  return stage !== "cancelled"
}

/** One row per person (the phone, else the e-mail): the newest order's details win. */
export function customerList(orders: AdOrder[], kind: ListKind, format: ListFormat): string {
  const seen = new Set<string>()
  const rows: string[][] = []
  for (const o of orders) {
    if (!wanted(kind, stageOf(o as any))) continue
    const m = orderMatch(o)
    const key = m.ph || m.em
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (format === "meta") rows.push([h(m.ph), h(m.em), h(m.fn), h(m.ln), h(m.ct), h("bd"), h(m.external_id)])
    // Google wants the phone hashed with its "+", and the country in plain letters
    else rows.push([m.ph ? sha256(googlePhone(m.ph)!) : "", h(m.em), h(m.fn), h(m.ln), "BD"])
  }
  const head = format === "meta" ? ["phone", "email", "fn", "ln", "ct", "country", "extern_id"] : ["Phone", "Email", "First Name", "Last Name", "Country"]
  return csv([head, ...rows])
}

/** Google Ads "conversion adjustments" upload: retract the conversions of cancelled and returned orders (Order ID = the transaction_id sent). */
export function googleRetractions(orders: AdOrder[], conversionName: string, now = new Date()): string {
  const time = (d: Date) => new Date(d.getTime() + 6 * 3600_000).toISOString().replace("T", " ").slice(0, 19)
  const rows = orders
    .filter((o) => ["cancelled", "returned"].includes(stageOf(o as any)))
    .map((o) => [transactionId(o.display_id), "RETRACT", time(now), String(orderValue(o)), "BDT", conversionName])
  return "Parameters:TimeZone=+0600\n" + csv([["Order ID", "Adjustment Type", "Adjustment Time", "Adjusted Value", "Adjusted Value Currency", "Conversion Name"], ...rows])
}

const FIELDS = [
  "id", "display_id", "created_at", "status", "total", "shipping_total", "email", "customer_id", "metadata",
  "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone", "shipping_address.city", "shipping_address.province",
  "fulfillments.id", "fulfillments.delivered_at",
]

export async function websiteOrders(container: MedusaContainer, days: number): Promise<AdOrder[]> {
  const from = new Date(Date.now() - days * 86400_000)
  return ((await readOrders(container, { fields: FIELDS, filters: { created_at: { $gte: from } } })) as AdOrder[]).filter((o) => !isCounterOrder(o))
}
