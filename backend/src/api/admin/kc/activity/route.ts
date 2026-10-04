import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listActivity } from "../../../../lib/activity"

/** GET /admin/kc/activity?q=&offset=&limit= — the shop's history of changes, newest first. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  res.json(await listActivity(req.scope, { q: q.q, offset: Number(q.offset) || 0, limit: Number(q.limit) || 50 }))
}
