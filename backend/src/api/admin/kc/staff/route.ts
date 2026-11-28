import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { addStaff, listStaff } from "../../../../lib/staff"
import { StaffAddBodyType } from "./validators"

/** GET /admin/kc/staff — who can sign in, and which of them is you. Owner only (cashiers cannot reach it). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ staff: await listStaff(req.scope), me: (req as any).auth_context?.actor_id || null })
}

/** POST /admin/kc/staff { name, email, role } — a new login; its password is in the answer, once. */
export async function POST(req: MedusaRequest<StaffAddBodyType>, res: MedusaResponse) {
  const out = await addStaff(req.scope, req.validatedBody)
  await record(req, "staff.add", `Login ${out.staff.email}`, `Added as ${out.staff.role}`)
  res.setHeader("cache-control", "no-store")
  res.json(out)
}
