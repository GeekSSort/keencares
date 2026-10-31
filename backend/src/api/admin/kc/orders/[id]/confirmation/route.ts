import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { decideOrder } from "../../../../../../lib/confirm"
import { ConfirmationBodyType } from "../../validators"

export async function POST(req: MedusaRequest<ConfirmationBodyType>, res: MedusaResponse) {
  const body = req.validatedBody
  const decision = body.decision
  try {
    const order = await decideOrder(req.scope, req.params.id, decision, "staff", body.note ?? undefined)
    if (!order) return res.status(404).json({ message: "Order not found" })
    res.json({ ok: true, confirmation: decision })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
