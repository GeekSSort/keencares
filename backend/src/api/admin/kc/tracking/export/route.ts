import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { customerList, googleRetractions, websiteOrders, type ListFormat, type ListKind } from "../../../../../lib/ad-exports"

/**
 * GET /admin/kc/tracking/export?file=list&kind=delivered|cancelled|all&format=meta|google&days=180
 *     /admin/kc/tracking/export?file=retract&days=90&conversion=Purchase
 * Owner only (not a till route). The customer lists are hashed; who downloaded which file is written to History.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  const days = Math.min(730, Math.max(1, Number(q.days) || 180))
  const orders = await websiteOrders(req.scope, days)
  const stamp = new Date().toISOString().slice(0, 10)
  let body: string, name: string
  if (q.file === "retract") {
    const conversion = (q.conversion || "Purchase").slice(0, 100)
    body = googleRetractions(orders, conversion)
    name = `google-ads-retractions-${stamp}.csv`
  } else {
    const kind: ListKind = q.kind === "cancelled" || q.kind === "all" ? q.kind : "delivered"
    const format: ListFormat = q.format === "google" ? "google" : "meta"
    body = customerList(orders, kind, format)
    name = `${format}-audience-${kind}-${days}d-${stamp}.csv`
  }
  await record(req, "tracking.export", "Ads file downloaded", `${name} (${body.split("\n").length - 2} rows)`)
  res.setHeader("content-type", "text/csv; charset=utf-8")
  res.setHeader("content-disposition", `attachment; filename="${name}"`)
  res.setHeader("cache-control", "private, no-store")
  res.send(body)
}
