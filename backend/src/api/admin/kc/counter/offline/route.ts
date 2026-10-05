import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { offlineCatalog, syncOfflineSale } from "../../../../../lib/offline"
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
  for (const sale of req.validatedBody.sales) {
    try {
      const r = await syncOfflineSale(req.scope, sale, req.auth_context?.actor_id)
      if (r.status === "synced") await record(req, "sale.offline", `Sale KC-${r.display_id}`, `Made offline as ${sale.receipt_no}; ${tk(r.total)} by ${sale.payment}${r.notes.length ? ". " + r.notes.join(" ") : ""}`)
      results.push(r)
    } catch (e: any) {
      results.push({ offline_id: sale.offline_id, error: String(e?.message || e) })
    }
  }
  res.json({ results })
}
