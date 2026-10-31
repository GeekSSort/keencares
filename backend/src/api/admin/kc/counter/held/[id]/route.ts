import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../../lib/kc-service"

/** DELETE /admin/kc/counter/held/:id — taken back, or thrown away. Deleting one that is already gone is fine. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await kc(req.scope).deleteHeldSales(req.params.id)
  res.json({ id: req.params.id, object: "held_sale", deleted: true })
}
