import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { offlineCatalog, syncOfflineSale } from "../../../../../lib/offline"
import { roleOf } from "../../../../../lib/roles"
import { getRules } from "../../../../../lib/shop-rules"
import { TG, tellOwner } from "../../../../../lib/telegram"
import { OfflineSalesBodyType } from "../validators"

/** GET /admin/kc/counter/offline — the catalogue the desktop app keeps on the counter PC for when the internet is down. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await offlineCatalog(req.scope))
}

/**
 * POST /admin/kc/counter/offline { sales } — sales made offline become counter orders. One sale failing does not
 * stop the rest; each result says what happened. Sending the same sale again returns the order it already became.
 */
export async function POST(req: AuthenticatedMedusaRequest<OfflineSalesBodyType>, res: MedusaResponse) {
  const results: Record<string, unknown>[] = []
  const userId = req.auth_context?.actor_id
  // the cap of this login, as for a sale rung up online: a cashier's discount limit (the owner has none)
  const cap = userId && (await roleOf(req.scope, userId)) === "cashier" ? (await getRules(req.scope)).cashier_discount_max : null
  for (const sale of req.validatedBody.sales) {
    try {
      const r = await syncOfflineSale(req.scope, sale, userId, cap)
      if (r.status === "synced") await record(req, "sale.offline", `Sale KC-${r.display_id}`, `Made offline as ${sale.receipt_no}; ${tk(r.total)} by ${sale.payment}${r.notes.length ? ". " + r.notes.join(" ") : ""}`)
      if (r.status === "synced" && r.overCap) await tellOwner(TG.offlineOverCap({ receipt: sale.receipt_no, order: r.display_id, note: r.notes.join(" ") }))
      results.push(r)
    } catch (e: any) {
      const reason = String(e?.message || e)
      results.push({ offline_id: sale.offline_id, error: reason })
      // goods and money have changed hands but no order exists: the owner is told (once per sale per 6 hours; the till retries every 20 seconds)
      if (shouldTellRejected(sale.offline_id, Date.now())) await tellOwner(TG.offlineRejected({ receipt: sale.receipt_no, payable: sale.payable, reason }))
    }
  }
  res.json({ results })
}

const toldAt = new Map<string, number>()
/** Said once per sale per 6 hours, however often the till sends it again. */
function shouldTellRejected(id: string, now: number): boolean {
  const last = toldAt.get(id)
  if (last !== undefined && now - last < 6 * 3600_000) return false
  toldAt.set(id, now)
  if (toldAt.size > 500) for (const [k, t] of toldAt) if (now - t > 6 * 3600_000) toldAt.delete(k)
  return true
}
