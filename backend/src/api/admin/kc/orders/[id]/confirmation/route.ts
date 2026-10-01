import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { decideOrder } from "../../../../../../lib/confirm"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { decision?: string; note?: string }
  const decision = body.decision === "cancelled" ? "cancelled" : "confirmed"
  try {
    const order = await decideOrder(req.scope, req.params.id, decision, "staff", body.note)
    if (!order) return res.status(404).json({ message: "Order not found" })
    res.json({ ok: true, confirmation: decision })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
