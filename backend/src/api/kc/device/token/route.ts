import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DeviceRefused, deviceToken } from "../../../../lib/devices"
import { PinRefused, personToken } from "../../../../lib/staff-pin"
import type { DeviceTokenBodyType } from "../../../admin/kc/devices/validators"

/**
 * POST /kc/device/token { id, secret, version }: a registered till computer swaps its secret for a staff token
 * (lib/devices.ts), as the login that registered it. With { user_id, pin } (or { user_id, ticket } later in the
 * same shift) the token is for that person instead (lib/staff-pin.ts, the app's lock screen). Public on purpose
 * (the computer has no token yet); rate-limited in middlewares.ts.
 */
export async function POST(req: MedusaRequest<DeviceTokenBodyType>, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const b = req.validatedBody
  try {
    res.json(b.user_id ? await personToken(req.scope, { ...b, user_id: b.user_id }) : await deviceToken(req.scope, b))
  } catch (e) {
    if (e instanceof DeviceRefused) return void res.status(e.code === "too_old" ? 426 : 401).json({ type: "device_refused", code: e.code, message: e.message })
    if (e instanceof PinRefused) return void res.status(e.code === "wait" ? 429 : 401).json({ type: "pin_refused", code: e.code, message: e.message, left: e.left ?? null })
    throw e
  }
}
