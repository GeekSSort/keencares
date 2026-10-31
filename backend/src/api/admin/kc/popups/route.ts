import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../lib/kc-service"
import { popupFields, PopupBodyType } from "./validators"

// GET /admin/kc/popups — every popup, newest first
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const popups = await kc(req.scope).listPopups({}, { order: { created_at: "DESC" }, take: 200 })
  res.json({ popups })
}

// POST /admin/kc/popups
export async function POST(req: MedusaRequest<PopupBodyType>, res: MedusaResponse) {
  const popup = await kc(req.scope).createPopups(popupFields(req.validatedBody) as any)
  res.status(201).json({ popup })
}
