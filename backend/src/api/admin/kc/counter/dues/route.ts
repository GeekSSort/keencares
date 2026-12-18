import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { collectDue, listDues } from "../../../../../lib/counter-sale"
import { onceByKey } from "../../../../../lib/once"
import { DueCollectBodyType } from "../validators"

/** GET /admin/kc/counter/dues — customers who bought on credit and what each still owes. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await listDues(req.scope))
}

/** POST /admin/kc/counter/dues { phone, amount, by } — money a customer pays towards what they owe. */
export async function POST(req: AuthenticatedMedusaRequest<DueCollectBodyType>, res: MedusaResponse) {
  const { request_key, ...body } = req.validatedBody
  const { value: r, again } = await onceByKey(request_key, () => collectDue(req.scope, body, req.auth_context?.actor_id))
  if (again) return res.status(200).json(r)
  await record(req, "due.collect", `${r.name || "Customer"} ${r.phone}`, `Paid ${tk(r.collected)} by ${r.by}; still owes ${tk(r.still_owed)}`)
  res.status(201).json(r)
}
