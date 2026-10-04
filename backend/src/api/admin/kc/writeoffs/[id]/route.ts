import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { undoWriteOff } from "../../../../../lib/writeoffs"

/** DELETE /admin/kc/writeoffs/:id — entered by mistake: the pieces go back on the shelf. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const row = await undoWriteOff(req.scope, req.params.id)
  await record(req, "stock.writeoff.undo", row.title, `Write-off of ${row.quantity} undone; the pieces are back on the shelf`)
  res.json({ id: req.params.id, object: "writeoff", deleted: true })
}
