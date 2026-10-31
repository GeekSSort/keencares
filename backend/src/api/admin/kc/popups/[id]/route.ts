import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/kc-service"
import { popupFields, PopupUpdateBodyType } from "../validators"

export async function POST(req: MedusaRequest<PopupUpdateBodyType>, res: MedusaResponse) {
  const popup = await kc(req.scope).updatePopups({ id: req.params.id, ...popupFields(req.validatedBody) } as any)
  res.json({ popup })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await kc(req.scope).deletePopups(req.params.id)
  res.json({ id: req.params.id, object: "popup", deleted: true })
}
