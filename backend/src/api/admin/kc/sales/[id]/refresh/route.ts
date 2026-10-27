import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { describeSale, refreshSale } from "../../../../../../lib/sales"

// POST /admin/kc/sales/:id/refresh — work the sale prices out again from today's prices
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const sale = await refreshSale(req.scope, req.params.id)
  await record(req, "autosale.refresh", `Automatic sale ${sale.name} prices refreshed`, describeSale(sale))
  res.json({ sale })
}
