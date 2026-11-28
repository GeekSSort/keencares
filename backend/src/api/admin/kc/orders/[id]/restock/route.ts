import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { restockReturned, undoRestock } from "../../../../../../lib/restock"

/** POST /admin/kc/orders/:id/restock — the returned parcel is back in hand: add its pieces to the shelf. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const out = await restockReturned(req.scope, req.params.id, (req as any).auth_context?.actor_id || null)
  await record(req, "stock.restock", `Returned parcel KC-${out.display_id}`, `${out.pieces} pieces back on the shelf${out.failed.length ? `; failed: ${out.failed.join(", ")}` : ""}`)
  res.json(out)
}

/** DELETE: pressed by mistake; takes the same pieces off again. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const out = await undoRestock(req.scope, req.params.id)
  await record(req, "stock.restock", `Returned parcel KC-${out.display_id}`, `Undone: ${out.pieces} pieces taken off the shelf${out.short ? `; ${out.short} were no longer there` : ""}`)
  res.json(out)
}
