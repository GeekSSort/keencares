import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { changeDevice } from "../../../../../lib/devices"
import { record } from "../../../../../lib/activity"
import type { DeviceChangeBodyType } from "../validators"

/** POST /admin/kc/devices/:id { name?, on? }: rename a till computer or switch it off / on (owner only). */
export async function POST(req: AuthenticatedMedusaRequest<DeviceChangeBodyType>, res: MedusaResponse) {
  const { before, name } = await changeDevice(req.scope, req.params.id, req.validatedBody)
  const b = req.validatedBody
  if (b.on !== undefined) await record(req, "device.switch", `Till computer ${b.on ? "switched on" : "switched off"}: ${name}`)
  if (b.name !== undefined && name !== before.name) await record(req, "device.rename", `Till computer renamed`, `${before.name} → ${name}`)
  res.json({ ok: true })
}
