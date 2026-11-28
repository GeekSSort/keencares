import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { record } from "../../../../../lib/activity"
import { forgetRole } from "../../../../../lib/roles"
import { removeStaff } from "../../../../../lib/staff"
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

/** DELETE /admin/kc/staff/:id — the login stops working, signed-in tills included. Not your own. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { email } = await removeStaff(req.scope, req.params.id, (req as any).auth_context?.actor_id || "")
  await record(req, "staff.remove", `Login ${email}`, "Removed")
  res.json({ id: req.params.id, deleted: true })
}
