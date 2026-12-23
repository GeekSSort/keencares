import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listDevices, registerDevice } from "../../../../lib/devices"
import { record } from "../../../../lib/activity"
import type { DeviceRegisterBodyType } from "./validators"

/** GET /admin/kc/devices: the till computers, newest first (owner only: not in the cashier's list). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ devices: await listDevices(req.scope) })
}

/** POST /admin/kc/devices { name, version }: the signed-in login registers this computer. The secret is shown once. */
export async function POST(req: AuthenticatedMedusaRequest<DeviceRegisterBodyType>, res: MedusaResponse) {
  const auth = req.auth_context
  const out = await registerDevice(req.scope, { userId: auth.actor_id, authIdentityId: auth.auth_identity_id, name: req.validatedBody.name, version: req.validatedBody.version })
  await record(req, "device.add", `Till computer added: ${req.validatedBody.name || "Till computer"}`)
  res.status(201).json(out)
}
