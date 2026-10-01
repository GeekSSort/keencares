import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { syncCourierStatuses } from "../../../../lib/courier-sync"

/** "Check courier updates now" button. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const changed = await syncCourierStatuses(req.scope)
  res.json({ changed })
}
