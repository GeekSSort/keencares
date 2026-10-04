import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { reorderList } from "../../../../../lib/purchases"

/** GET /admin/kc/purchases/reorder — what is running out, grouped by the supplier it last came from. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await reorderList(req.scope))
}
