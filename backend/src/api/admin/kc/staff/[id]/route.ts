import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { record } from "../../../../../lib/activity"
import { forgetRole } from "../../../../../lib/roles"
import { StaffRoleBodyType } from "../validators"

/** POST /admin/kc/staff/:id { role } — the owner sets what a staff login may do. Cashiers cannot reach this route. */
export async function POST(req: MedusaRequest<StaffRoleBodyType>, res: MedusaResponse) {
  const users = req.scope.resolve(Modules.USER)
  if (req.params.id === (req as any).auth_context?.actor_id && req.validatedBody.role !== "owner") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You cannot take the owner role away from your own login")
  }
  const user = await users.retrieveUser(req.params.id, { select: ["id", "email", "metadata"] })
  await users.updateUsers({ id: user.id, metadata: { ...(user.metadata || {}), kc_role: req.validatedBody.role } })
  forgetRole(user.id)
  await record(req, "staff.role", `Login ${user.email}`, `Role ${user.metadata?.kc_role === "cashier" ? "cashier" : "owner"} → ${req.validatedBody.role}`)
  res.json({ id: user.id, role: req.validatedBody.role })
}
