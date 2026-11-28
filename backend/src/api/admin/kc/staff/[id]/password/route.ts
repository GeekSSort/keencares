import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { setStaffPassword } from "../../../../../../lib/staff"

/** POST /admin/kc/staff/:id/password — a new password for a staff login, shown once. Owner only. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const out = await setStaffPassword(req.scope, req.params.id, (req as any).auth_context?.actor_id || "")
  await record(req, "staff.password", `Login ${out.email}`, "Password changed")
  res.setHeader("cache-control", "no-store")
  res.json(out)
}
