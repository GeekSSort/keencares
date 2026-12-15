import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { kc } from "../../../../../lib/kc-service"
import { AdLeadBodyType } from "../../ad-pages/validators"

// POST /admin/kc/ad-leads/:id { status, note }: staff called them, or they are not interested (or back to the list)
export async function POST(req: MedusaRequest<AdLeadBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const lead = await kc(req.scope).updateAdLeads({ id: req.params.id, ...(b.status ? { status: b.status } : {}), ...(b.note !== undefined ? { note: b.note?.trim() || null } : {}) } as any)
  await record(req, "adpage.lead", `Ad page lead ${lead.phone} marked ${lead.status}`, b.note ? `note: ${b.note}` : "")
  res.json({ lead })
}
