import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/kc-service"
import { TicketUpdateBodyType } from "../../../../store/support-tickets/validators"

/** POST /admin/kc/support-tickets/:id  { status?, staff_note? } */
export async function POST(req: MedusaRequest<TicketUpdateBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const patch: Record<string, any> = { id: req.params.id }
  if (b.staff_note !== undefined) patch.staff_note = b.staff_note || null
  if (b.status) {
    patch.status = b.status
    patch.resolved_at = b.status === "resolved" ? new Date() : null
  }
  const ticket = await kc(req.scope).updateSupportTickets(patch as any)
  res.json({ ticket })
}
