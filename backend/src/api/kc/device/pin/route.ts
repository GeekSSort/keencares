import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DeviceRefused } from "../../../../lib/devices"
import { PinRefused, setOwnPin } from "../../../../lib/staff-pin"
import type { DeviceOwnPinBodyType } from "../../../admin/kc/devices/validators"

/**
 * POST /kc/device/pin { id, secret, email, password, pin }: at a registered till computer a person sets their own
 * PIN, proving who they are with their e-mail and password (the lock screen's "Set my PIN"). Rate-limited.
 */
export async function POST(req: MedusaRequest<DeviceOwnPinBodyType>, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  try {
    res.json(await setOwnPin(req.scope, req.validatedBody))
  } catch (e) {
    if (e instanceof DeviceRefused) return void res.status(e.code === "too_old" ? 426 : 401).json({ type: "device_refused", code: e.code, message: e.message })
    if (e instanceof PinRefused) return void res.status(e.code === "no_person" ? 401 : 400).json({ type: "pin_refused", code: e.code, message: e.message })
    throw e
  }
}
