import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DeviceRefused } from "../../../../lib/devices"
import { pinPeople } from "../../../../lib/staff-pin"
import type { DeviceAskBodyType } from "../../../admin/kc/devices/validators"

/**
 * POST /kc/device/staff { id, secret }: who can sign in at this till computer with a PIN (names and roles only),
 * for the desktop app's lock screen. Only a registered computer may ask; rate-limited in middlewares.ts.
 */
export async function POST(req: MedusaRequest<DeviceAskBodyType>, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  try {
    res.json(await pinPeople(req.scope, req.validatedBody))
  } catch (e) {
    if (e instanceof DeviceRefused) return void res.status(e.code === "too_old" ? 426 : 401).json({ type: "device_refused", code: e.code, message: e.message })
    throw e
  }
}
