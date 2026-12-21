import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DeviceRefused, deviceToken } from "../../../../lib/devices"
import type { DeviceTokenBodyType } from "../../../admin/kc/devices/validators"

/**
 * POST /kc/device/token { id, secret, version }: a registered till computer swaps its secret for a staff token
 * (lib/devices.ts). Public on purpose (the computer has no token yet); rate-limited in middlewares.ts.
 */
export async function POST(req: MedusaRequest<DeviceTokenBodyType>, res: MedusaResponse) {
  try {
    res.setHeader("Cache-Control", "no-store")
    res.json(await deviceToken(req.scope, req.validatedBody))
  } catch (e) {
    if (e instanceof DeviceRefused) return void res.status(e.code === "too_old" ? 426 : 401).json({ type: "device_refused", code: e.code, message: e.message })
    throw e
  }
}
