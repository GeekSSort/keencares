import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { contact, crmList, CrmTab } from "../../../../lib/crm"
import { ContactBodyType } from "./validators"

/** GET /admin/kc/crm?tab=now|reminded|later|customers&q=&where=website|counter|repeat&sort=spent|orders&offset=&limit= — one tab of Admin > Reminders. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { tab, q, where, sort, offset, limit } = req.query as Record<string, string>
  res.json(await crmList(req.scope, { tab: (["now", "reminded", "later", "customers"].includes(tab) ? tab : "now") as CrmTab, q, where, sort, offset: Number(offset) || 0, limit: Number(limit) || 50 }))
}

/** POST /admin/kc/crm — get in touch (sms sends the text; whatsapp / call record that staff did it), keep a note, or stop / resume reminders. */
export async function POST(req: MedusaRequest<ContactBodyType>, res: MedusaResponse) {
  const user = (req as any).auth_context?.actor_id as string | undefined
  const email = user ? (await req.scope.resolve("user").retrieveUser(user, { select: ["id", "email"] }).catch(() => null))?.email : null
  const { row, phone, about } = await contact(req.scope, req.validatedBody, email || user || "staff")
  const said = { sms: "Reminder SMS sent", whatsapp: "Reminded on WhatsApp", call: "Called about a refill", note: "Customer note", stop: "Reminders stopped", resume: "Reminders resumed", followup: row.due_on ? `Follow-up set for ${row.due_on}` : "Follow-up cleared" }[row.how as string]!
  await record(req, `crm.${row.how}`, `${said}: ${phone}`, about || row.note)
  res.json({ contact: row })
}
