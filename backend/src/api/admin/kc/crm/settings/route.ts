import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { getCrm, saveCrm } from "../../../../../lib/crm"
import { CrmSettingsBodyType } from "../validators"

/** POST /admin/kc/crm/settings — automatic reminders on or off, how many days before, and whether counter customers are texted. */
export async function POST(req: MedusaRequest<CrmSettingsBodyType>, res: MedusaResponse) {
  const before = await getCrm(req.scope)
  const settings = await saveCrm(req.scope, req.validatedBody)
  const say = (s: typeof settings) => `${s.auto ? "automatic" : "by hand"}, ${s.days_before} days before, counter customers ${s.counter_sms ? "texted" : "not texted"}`
  await record(req, "crm.settings", "Reminder settings changed", `${say(before)} → ${say(settings)}`)
  res.json({ settings })
}
