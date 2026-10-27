import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { deleteSale, describeSale, updateSale } from "../../../../../lib/sales"
import { SaleUpdateBodyType } from "../validators"

export async function POST(req: MedusaRequest<SaleUpdateBodyType>, res: MedusaResponse) {
  const { before, after } = await updateSale(req.scope, req.params.id, req.validatedBody)
  const day = (d: any) => (d ? new Date(d).toISOString().slice(0, 16).replace("T", " ") : "open")
  await record(req, "autosale.edit", `Automatic sale ${after.name}`,
    `${before.name}: ${describeSale(before)}, ${day(before.starts_at)} to ${day(before.ends_at)} → ${after.name}: ${describeSale(after)}, ${day(after.starts_at)} to ${day(after.ends_at)}`)
  res.json({ sale: after })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const before = await deleteSale(req.scope, req.params.id)
  await record(req, "autosale.delete", `Automatic sale ${before.name} deleted`, describeSale(before))
  res.json({ id: req.params.id, object: "sale", deleted: true })
}
